import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  aiHintUsages,
  booths,
  partyEntries,
  partyGames,
  partyRounds,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  submissions,
  type BoothRow,
  type PlayerAssignmentRow,
  type PlayerRow,
  type QuestionRow,
  type RewardTierRow,
  type SessionRow,
  type SubmissionRow,
} from "@/db/schema";
import {
  computePlayerScoreBreakdown,
  type PlayerScoreInputAssignment,
  type PlayerScoreInputSubmission,
} from "@/lib/game/scoring-engine";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import { buildTimerMeta, isPlayerTimerExpired } from "@/lib/game/timer-engine";
import type {
  PublicAssignmentDetailDTO,
  PublicAssignmentSummaryDTO,
  PublicPlayerDTO,
  PublicSessionDTO,
  QuestProgressDTO,
  QuestStateDTO,
  RewardTierDTO,
} from "@/types/api";
import {
  partyGameConfigSchema,
  type ActivePartyGameSummaryDTO,
  type DeathByAiPrompt,
  type DeathByAiVerdict,
  type PartyRoundDTO,
} from "@/types/party-game";
import {
  parseScoringConfig,
  type ExplainableFeedbackDTO,
  type FlagStatus,
  type GradingStatus,
  type ScoringConfig,
} from "@/types/question";

export const DETERMINISTIC_COOLDOWN_MS = 5000;
export const OPEN_TEXT_COOLDOWN_MS = 3000;
export const OPEN_TEXT_MAX_ATTEMPTS = 5;

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function safeJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function toPublicSessionDTO(session: SessionRow): PublicSessionDTO {
  return {
    id: session.id,
    name: session.name,
    joinCode: session.joinCode,
    status: session.status,
    returnRoomLocation: session.returnRoomLocation,
    playerDurationMinutes: session.playerDurationMinutes,
    walkBackBufferMinutes: session.walkBackBufferMinutes,
    returnByAt: session.returnByAt,
    hardPlayCutoffAt: session.hardPlayCutoffAt,
    scoringConfig: parseScoringConfig(session.scoringConfigJson),
    endedAt: session.endedAt,
  };
}

export function toPublicPlayerDTO(player: PlayerRow): PublicPlayerDTO {
  return {
    id: player.id,
    sessionId: player.sessionId,
    playerCode: player.playerCode,
    nickname: player.nickname,
    runStatus: player.runStatus,
    allocatedDurationMs: player.allocatedDurationMs,
    runStartedAt: player.runStartedAt,
    runEndsAt: player.runEndsAt,
    pausedAt: player.pausedAt,
    pausedRemainingMs: player.pausedRemainingMs,
    totalPausedMs: player.totalPausedMs,
    finishedAt: player.finishedAt,
    inWaitingRoom: player.inWaitingRoom,
    seededPoints: player.seededPoints,
    seededSolvedCount: player.seededSolvedCount,
    waitingRoomBonusPoints: player.waitingRoomBonusPoints,
    redeemedAt: player.redeemedAt,
    redeemedTierName: player.redeemedTierName,
    joinedAt: player.joinedAt,
  };
}

export function toRewardTierDTO(tier: RewardTierRow): RewardTierDTO {
  return {
    id: tier.id,
    tierName: tier.tierName,
    description: tier.description,
    badgeColor: tier.badgeColor,
    priority: tier.priority,
    minPoints: tier.minPoints,
    minCluesSolved: tier.minCluesSolved,
    maxAiAssistedClues: tier.maxAiAssistedClues,
    isActive: tier.isActive,
  };
}

export async function lazyExpirePlayerIfNeeded(
  player: PlayerRow,
  now: number,
  touchLastSeen = false
): Promise<PlayerRow> {
  if (
    player.runStatus === "running" &&
    isPlayerTimerExpired({
      runStatus: player.runStatus,
      runEndsAt: player.runEndsAt,
      now,
    })
  ) {
    const finishedAt = player.finishedAt ?? player.runEndsAt ?? now;
    const updated = await db
      .update(players)
      .set({
        runStatus: "ended",
        finishedAt,
        pausedAt: null,
        pausedRemainingMs: null,
        ...(touchLastSeen ? { lastSeenAt: now } : {}),
      })
      .where(and(eq(players.id, player.id), eq(players.runStatus, "running")))
      .returning();

    if (updated[0]) {
      return updated[0];
    }

    const refreshed = await db
      .select()
      .from(players)
      .where(eq(players.id, player.id))
      .limit(1);
    return refreshed[0] ?? player;
  }

  if (touchLastSeen) {
    const updated = await db
      .update(players)
      .set({ lastSeenAt: now })
      .where(eq(players.id, player.id))
      .returning();
    if (updated[0]) {
      return updated[0];
    }
  }

  return player;
}

export function isInjectionOnlySubmission(sub: SubmissionRow): boolean {
  const feedback = safeJsonParse<Partial<ExplainableFeedbackDTO> | null>(
    sub.explainableFeedbackJson,
    null
  );
  return feedback?.injection === "injection_only";
}

/** Tries used on a question. The first pure prompt injection is free. */
export function countUsedAttempts(subs: SubmissionRow[]): number {
  return subs.length - (subs.some(isInjectionOnlySubmission) ? 1 : 0);
}

/** Tries remaining, or null for question types without a limit. */
export function computeAttemptsLeft(questionType: string, attemptCount: number): number | null {
  return questionType === "open_text" ? Math.max(0, OPEN_TEXT_MAX_ATTEMPTS - attemptCount) : null;
}

export interface AssignmentJoinedRow {
  assignment: PlayerAssignmentRow;
  booth: BoothRow;
  question: QuestionRow;
}

export function computeSubmissionCooldownUntilMs(args: {
  questionType: string;
  latestSubmission: SubmissionRow | null;
  attemptCount: number;
  now: number;
}): number | null {
  const { questionType, latestSubmission, attemptCount, now } = args;
  if (!latestSubmission) return null;

  if (questionType === "open_text") {
    if (attemptCount >= OPEN_TEXT_MAX_ATTEMPTS) {
      return null;
    }
    const until = latestSubmission.createdAt + OPEN_TEXT_COOLDOWN_MS;
    return until > now ? until : null;
  }

  if (!latestSubmission.isCorrect) {
    const until = latestSubmission.createdAt + DETERMINISTIC_COOLDOWN_MS;
    return until > now ? until : null;
  }

  return null;
}

function summarizeAssignmentSubmissions(args: {
  subs: SubmissionRow[];
  scoringConfig: ScoringConfig;
  maxPoints: number;
}): {
  isSolved: boolean;
  solvedBeforeCutoff: boolean;
  bestQualityScore: number;
  bestPointsAwarded: number;
  gradingStatus: GradingStatus | null;
  flagStatus: FlagStatus | null;
  attemptCount: number;
  lastAttemptAt: number | null;
  latestSubmission: SubmissionRow | null;
} {
  const { subs, scoringConfig, maxPoints } = args;
  if (subs.length === 0) {
    return {
      isSolved: false,
      solvedBeforeCutoff: false,
      bestQualityScore: 0,
      bestPointsAwarded: 0,
      gradingStatus: null,
      flagStatus: null,
      attemptCount: 0,
      lastAttemptAt: null,
      latestSubmission: null,
    };
  }

  let bestPointsAwarded = 0;
  let bestQualityScore = 0;
  let isSolved = false;
  let solvedBeforeCutoff = false;
  let lastAttemptAt = 0;
  let latestSubmission: SubmissionRow = subs[0];

  for (const sub of subs) {
    if (
      sub.createdAt > lastAttemptAt ||
      (sub.createdAt === lastAttemptAt && sub.attemptNumber > latestSubmission.attemptNumber)
    ) {
      lastAttemptAt = sub.createdAt;
      latestSubmission = sub;
    }

    const effectivePoints =
      sub.gradingStatus === "overridden" && sub.adminOverridePoints !== null
        ? Math.max(0, sub.adminOverridePoints)
        : Math.max(0, sub.pointsAwarded);

    if (effectivePoints > bestPointsAwarded) {
      bestPointsAwarded = effectivePoints;
    }

    const effectiveQuality =
      sub.gradingStatus === "overridden" &&
      sub.adminOverridePoints !== null &&
      maxPoints > 0
        ? Math.max(sub.qualityScore, Math.min(1, sub.adminOverridePoints / maxPoints))
        : sub.qualityScore;

    if (effectiveQuality > bestQualityScore) {
      bestQualityScore = effectiveQuality;
    }

    const subSolved =
      sub.isCorrect ||
      (sub.gradingStatus === "overridden" &&
        sub.adminOverridePoints !== null &&
        sub.adminOverridePoints > 0) ||
      (sub.gradingStatus === "graded" &&
        sub.qualityScore >= scoringConfig.passQualityThreshold);

    if (subSolved) {
      isSolved = true;
      if (sub.beforeCutoff) {
        solvedBeforeCutoff = true;
      }
    }
  }

  return {
    isSolved,
    solvedBeforeCutoff,
    bestQualityScore,
    bestPointsAwarded,
    gradingStatus: latestSubmission.gradingStatus,
    flagStatus: latestSubmission.flagStatus,
    attemptCount: countUsedAttempts(subs),
    lastAttemptAt,
    latestSubmission,
  };
}

export function buildPublicAssignmentSummary(args: {
  row: AssignmentJoinedRow;
  subs: SubmissionRow[];
  usedAiHint: boolean;
  scoringConfig: ScoringConfig;
}): PublicAssignmentSummaryDTO {
  const { row, subs, usedAiHint, scoringConfig } = args;
  const stats = summarizeAssignmentSubmissions({
    subs,
    scoringConfig,
    maxPoints: row.question.maxPoints,
  });

  return {
    assignmentId: row.assignment.id,
    boothId: row.booth.id,
    questionId: row.question.id,
    displayOrder: row.assignment.displayOrder,
    courseCode: row.booth.courseCode,
    courseName: row.booth.courseName,
    jaeRange: row.booth.jaeRange,
    courseUrl: row.booth.courseUrl,
    boothTitle: row.booth.title,
    locationHint: row.booth.locationHint,
    variantLabel: row.question.variantLabel,
    promptTitle: row.question.promptTitle,
    questionType: row.question.questionType,
    maxPoints: row.question.maxPoints,
    isExcludedByRescue: row.assignment.isExcludedByRescue,
    isSolved: stats.isSolved,
    solvedBeforeCutoff: stats.solvedBeforeCutoff,
    gradingStatus: stats.gradingStatus,
    flagStatus: stats.flagStatus,
    bestQualityScore: stats.bestQualityScore,
    bestPointsAwarded: stats.bestPointsAwarded,
    usedAiHint,
    attemptCount: stats.attemptCount,
    attemptsLeft: computeAttemptsLeft(row.question.questionType, stats.attemptCount),
    lastAttemptAt: stats.lastAttemptAt,
  };
}

export function buildPublicAssignmentDetail(args: {
  row: AssignmentJoinedRow;
  subs: SubmissionRow[];
  usedAiHint: boolean;
  scoringConfig: ScoringConfig;
  now: number;
}): PublicAssignmentDetailDTO {
  const { row, subs, usedAiHint, scoringConfig, now } = args;
  const stats = summarizeAssignmentSubmissions({
    subs,
    scoringConfig,
    maxPoints: row.question.maxPoints,
  });
  const latest = stats.latestSubmission;

  let explainableFeedback: ExplainableFeedbackDTO | null = null;
  if (latest) {
    const parsed = safeJsonParse<ExplainableFeedbackDTO | null>(
      latest.explainableFeedbackJson,
      null
    );
    if (parsed && typeof parsed === "object") {
      explainableFeedback = {
        ...parsed,
        pointsAwarded:
          latest.gradingStatus === "overridden" && latest.adminOverridePoints !== null
            ? latest.adminOverridePoints
            : parsed.pointsAwarded ?? latest.pointsAwarded,
        isPendingReview:
          latest.gradingStatus === "pending_review"
            ? true
            : latest.gradingStatus === "overridden"
              ? false
              : parsed.isPendingReview,
        isOverridden:
          latest.gradingStatus === "overridden" ? true : parsed.isOverridden,
        adminOverrideNote:
          latest.adminOverrideNote ?? parsed.adminOverrideNote ?? null,
      };
    }
  }

  return {
    assignmentId: row.assignment.id,
    boothId: row.booth.id,
    questionId: row.question.id,
    displayOrder: row.assignment.displayOrder,
    courseCode: row.booth.courseCode,
    courseName: row.booth.courseName,
    jaeRange: row.booth.jaeRange,
    courseUrl: row.booth.courseUrl,
    boothTitle: row.booth.title,
    locationHint: row.booth.locationHint,
    variantLabel: row.question.variantLabel,
    promptTitle: row.question.promptTitle,
    questionType: row.question.questionType,
    maxPoints: row.question.maxPoints,
    isExcludedByRescue: row.assignment.isExcludedByRescue,
    isSolved: stats.isSolved,
    solvedBeforeCutoff: stats.solvedBeforeCutoff,
    gradingStatus: stats.gradingStatus,
    flagStatus: stats.flagStatus,
    bestQualityScore: stats.bestQualityScore,
    bestPointsAwarded: stats.bestPointsAwarded,
    usedAiHint,
    attemptCount: stats.attemptCount,
    attemptsLeft: computeAttemptsLeft(row.question.questionType, stats.attemptCount),
    lastAttemptAt: stats.lastAttemptAt,
    narrativeText: row.question.narrativeText,
    imageUrl: row.question.imageUrl,
    publicConfig: safeJsonObject(row.question.publicConfigJson),
    cooldownUntilMs: computeSubmissionCooldownUntilMs({
      questionType: row.question.questionType,
      latestSubmission: latest,
      attemptCount: stats.attemptCount,
      now,
    }),
    latestSubmissionId: latest?.id ?? null,
    latestSubmittedPayload: latest
      ? safeJsonObject(latest.submittedPayloadJson)
      : null,
    explainableFeedback,
    playerFlagReason: latest?.playerFlagReason ?? null,
  };
}

function formatPartyGameTitle(gameSlug: string): string {
  if (gameSlug === "death_by_ai") {
    return "Death by AI";
  }
  return gameSlug
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function getActivePartyGameSummary(
  sessionId: string
): Promise<ActivePartyGameSummaryDTO | null> {
  const activeGames = await db
    .select()
    .from(partyGames)
    .where(and(eq(partyGames.sessionId, sessionId), eq(partyGames.status, "active")))
    .orderBy(desc(partyGames.createdAt))
    .limit(1);

  const game = activeGames[0];
  if (!game) {
    return null;
  }

  const roundRows = await db
    .select()
    .from(partyRounds)
    .where(
      and(
        eq(partyRounds.partyGameId, game.id),
        eq(partyRounds.roundNumber, game.currentRoundNumber)
      )
    )
    .limit(1);

  const round = roundRows[0] ?? null;
  let currentRound: PartyRoundDTO | null = null;

  if (round) {
    const entries = await db
      .select({
        votedForEntryId: partyEntries.votedForEntryId,
        voteCount: partyEntries.voteCount,
      })
      .from(partyEntries)
      .where(eq(partyEntries.partyRoundId, round.id));

    const sumVotes = entries.reduce((acc, e) => acc + Math.max(0, e.voteCount), 0);
    const voterCount = entries.filter((e) => e.votedForEntryId !== null).length;

    const parsedPrompt = safeJsonObject(round.promptJson) as
      | DeathByAiPrompt
      | Record<string, unknown>;
    const parsedResults = safeJsonObject(round.resultsJson) as {
      verdicts?: DeathByAiVerdict[];
      spotlightEntryId?: string | null;
      winnerEntryId?: string | null;
    };

    currentRound = {
      id: round.id,
      partyGameId: round.partyGameId,
      roundNumber: round.roundNumber,
      phase: round.phase,
      prompt: parsedPrompt,
      results: parsedResults,
      phaseEndsAt: round.phaseEndsAt,
      submissionCount: entries.length,
      totalVoteCount: Math.max(sumVotes, voterCount),
    };
  }

  const rawConfig = safeJsonObject(game.configJson);
  const parsedConfig = partyGameConfigSchema.safeParse(rawConfig);
  const config = parsedConfig.success
    ? parsedConfig.data
    : partyGameConfigSchema.parse({});

  return {
    id: game.id,
    sessionId: game.sessionId,
    gameSlug: game.gameSlug,
    title: formatPartyGameTitle(game.gameSlug),
    status: game.status,
    currentRoundNumber: game.currentRoundNumber,
    config,
    currentRound,
  };
}

export async function buildPlayerProgressSnapshot(args: {
  session: SessionRow;
  player: PlayerRow;
  serverNow: number;
}): Promise<{
  progress: QuestProgressDTO;
  tiers: RewardTierDTO[];
  nonExcludedAssignments: AssignmentJoinedRow[];
  submissionsByAssignment: Map<string, SubmissionRow[]>;
  aiHintQuestionIds: Set<string>;
  scoringConfig: ScoringConfig;
}> {
  const { session, player, serverNow } = args;
  const scoringConfig = parseScoringConfig(session.scoringConfigJson);

  const [assignmentRows, submissionRows, hintRows, tierRows] = await Promise.all([
    db
      .select({
        assignment: playerAssignments,
        booth: booths,
        question: questions,
      })
      .from(playerAssignments)
      .innerJoin(booths, eq(playerAssignments.boothId, booths.id))
      .innerJoin(questions, eq(playerAssignments.questionId, questions.id))
      .where(eq(playerAssignments.playerId, player.id))
      .orderBy(asc(playerAssignments.displayOrder)),
    db
      .select()
      .from(submissions)
      .where(eq(submissions.playerId, player.id))
      .orderBy(asc(submissions.attemptNumber), asc(submissions.createdAt)),
    db
      .select({ questionId: aiHintUsages.questionId })
      .from(aiHintUsages)
      .where(eq(aiHintUsages.playerId, player.id)),
    db.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
  ]);

  const nonExcludedAssignments = assignmentRows.filter(
    (row) => !row.assignment.isExcludedByRescue
  );

  const submissionsByAssignment = new Map<string, SubmissionRow[]>();
  for (const sub of submissionRows) {
    const list = submissionsByAssignment.get(sub.assignmentId);
    if (list) {
      list.push(sub);
    } else {
      submissionsByAssignment.set(sub.assignmentId, [sub]);
    }
  }

  const aiHintQuestionIds = new Set(hintRows.map((h) => h.questionId));
  const tiers = tierRows.map(toRewardTierDTO);

  const scoreInputAssignments: PlayerScoreInputAssignment[] = nonExcludedAssignments.map(
    (row) => ({
      assignmentId: row.assignment.id,
      questionId: row.assignment.questionId,
      isExcludedByRescue: row.assignment.isExcludedByRescue,
    })
  );

  const scoreInputSubmissions: PlayerScoreInputSubmission[] = submissionRows.map(
    (sub) => ({
      assignmentId: sub.assignmentId,
      gradingStatus: sub.gradingStatus,
      isCorrect: sub.isCorrect,
      qualityScore: sub.qualityScore,
      pointsAwarded: sub.pointsAwarded,
      adminOverridePoints: sub.adminOverridePoints,
      beforeCutoff: sub.beforeCutoff,
    })
  );

  const scoreBreakdown = computePlayerScoreBreakdown({
    player: {
      runStatus: player.runStatus,
      allocatedDurationMs: player.allocatedDurationMs,
      runStartedAt: player.runStartedAt,
      runEndsAt: player.runEndsAt,
      pausedAt: player.pausedAt,
      pausedRemainingMs: player.pausedRemainingMs,
      totalPausedMs: player.totalPausedMs,
      finishedAt: player.finishedAt,
      seededPoints: player.seededPoints,
      seededSolvedCount: player.seededSolvedCount,
      waitingRoomBonusPoints: player.waitingRoomBonusPoints,
    },
    assignments: scoreInputAssignments,
    submissions: scoreInputSubmissions,
    aiHintQuestionIds,
    scoringConfig,
    serverNow,
  });

  const tierEvaluation = evaluatePlayerTier({
    totalPoints: scoreBreakdown.totalPoints,
    solvedBeforeCutoffCount: scoreBreakdown.solvedBeforeCutoffCount,
    aiAssistedCluesCount: scoreBreakdown.aiAssistedCluesCount,
    tiers,
  });

  const progress: QuestProgressDTO = {
    totalActiveBooths: scoreBreakdown.totalAssignedBooths,
    solvedBeforeCutoffCount: scoreBreakdown.solvedBeforeCutoffCount,
    solvedTotalCount: scoreBreakdown.solvedTotalCount,
    aiAssistedCluesCount: scoreBreakdown.aiAssistedCluesCount,
    scoreBreakdown,
    tierEvaluation,
  };

  return {
    progress,
    tiers,
    nonExcludedAssignments,
    submissionsByAssignment,
    aiHintQuestionIds,
    scoringConfig,
  };
}

export async function buildQuestStateDTO(args: {
  session: SessionRow;
  player: PlayerRow;
  serverNow: number;
}): Promise<QuestStateDTO> {
  const { session, player, serverNow } = args;

  const [snapshot, activePartyGameSummary] = await Promise.all([
    buildPlayerProgressSnapshot({ session, player, serverNow }),
    getActivePartyGameSummary(session.id),
  ]);

  const timerMeta = buildTimerMeta({
    session: {
      status: session.status,
      playerDurationMinutes: session.playerDurationMinutes,
      returnByAt: session.returnByAt,
      hardPlayCutoffAt: session.hardPlayCutoffAt,
    },
    player: {
      runStatus: player.runStatus,
      allocatedDurationMs: player.allocatedDurationMs,
      runEndsAt: player.runEndsAt,
      pausedRemainingMs: player.pausedRemainingMs,
    },
    serverNow,
  });

  // HARD INVARIANT: Questions remain completely hidden while runStatus === "not_started"
  const assignments: PublicAssignmentSummaryDTO[] =
    player.runStatus === "not_started"
      ? []
      : snapshot.nonExcludedAssignments.map((row) =>
          buildPublicAssignmentSummary({
            row,
            subs: snapshot.submissionsByAssignment.get(row.assignment.id) ?? [],
            usedAiHint: snapshot.aiHintQuestionIds.has(row.assignment.questionId),
            scoringConfig: snapshot.scoringConfig,
          })
        );

  return {
    serverNow,
    session: toPublicSessionDTO(session),
    player: toPublicPlayerDTO(player),
    timerMeta,
    progress: snapshot.progress,
    assignments,
    tiers: snapshot.tiers,
    activePartyGameSummary,
  };
}
