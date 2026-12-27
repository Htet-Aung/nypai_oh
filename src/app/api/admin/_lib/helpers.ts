import { and, asc, desc, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  aiHintUsages,
  auditLogs,
  booths,
  partyEntries,
  partyGames,
  partyRounds,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  sessions,
  submissions,
  type BoothRow,
  type PlayerAssignmentRow,
  type PlayerRow,
  type QuestionRow,
  type RewardTierRow,
  type SessionRow,
  type SubmissionRow,
} from "@/db/schema";
import { computePlayerScoreBreakdown } from "@/lib/game/scoring-engine";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import { computePersonalRemainingMs } from "@/lib/game/timer-engine";
import {
  partyGameConfigSchema,
  type ActivePartyGameSummaryDTO,
  type DeathByAiVerdict,
  type PartyEntryDTO,
  type PartyGameConfig,
  type PartyRoundDTO,
} from "@/types/party-game";
import {
  parseScoringConfig,
  type ExplainableFeedbackDTO,
  type GradingAuditDTO,
} from "@/types/question";
import type {
  AdminBoothDTO,
  AdminGradingQueueItemDTO,
  AdminPlayerSummaryDTO,
  AdminQuestionDTO,
  PublicPlayerDTO,
  PublicSessionDTO,
  RewardTierDTO,
  SessionTelemetryDTO,
  StaffRole,
  VerifyLookupDTO,
  VerifyPlayerAssignmentStatusDTO,
} from "@/types/api";

export type DbExecutor =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Lazy-expires running player timers whose personal runEndsAt has elapsed (+1s grace).
 * Note: Sessions remain active until an Admin ends them so returning players can
 * play waiting-room party games and claim prizes.
 */
export async function syncExpiredPlayerRuns(
  now = Date.now(),
  executor: DbExecutor = db,
  sessionId?: string
): Promise<void> {
  const conditions = [
    eq(players.runStatus, "running"),
    isNotNull(players.runEndsAt),
    lt(players.runEndsAt, now - 1000),
  ];
  if (sessionId) {
    conditions.push(eq(players.sessionId, sessionId));
  }

  const expiredRows = await executor
    .select({ id: players.id, runEndsAt: players.runEndsAt, finishedAt: players.finishedAt })
    .from(players)
    .where(and(...conditions));

  for (const row of expiredRows) {
    await executor
      .update(players)
      .set({
        runStatus: "ended",
        finishedAt: row.finishedAt ?? row.runEndsAt ?? now,
      })
      .where(and(eq(players.id, row.id), eq(players.runStatus, "running")));
  }
}

export async function writeAuditLog(
  params: {
    sessionId?: string | null;
    actorRole: StaffRole;
    action: string;
    targetId?: string | null;
    details?: Record<string, unknown>;
    createdAt?: number;
  },
  executor: DbExecutor = db
): Promise<void> {
  await executor.insert(auditLogs).values({
    id: `aud_${nanoid(10)}`,
    sessionId: params.sessionId ?? null,
    actorRole: params.actorRole,
    action: params.action,
    targetId: params.targetId ?? null,
    detailsJson: JSON.stringify(params.details ?? {}),
    createdAt: params.createdAt ?? Date.now(),
  });
}

export function safeParseJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function itemTexts(items: unknown): Map<string, string> {
  if (!Array.isArray(items)) return new Map();
  return new Map(
    (items as Array<{ id?: unknown; text?: unknown }>).map((i) => [String(i?.id), String(i?.text)])
  );
}

/** The full question as the player saw it. */
export function describeQuestion(
  narrativeText: string,
  publicConfig: Record<string, unknown>
): string {
  return [narrativeText, publicConfig.question ?? publicConfig.prompt]
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .join("\n\n");
}

/** A submitted answer in words instead of option ids. */
export function describeAnswer(
  publicConfig: Record<string, unknown>,
  payload: Record<string, unknown>
): string {
  if (typeof payload.answer === "string") return payload.answer;
  if (typeof payload.optionId === "string") {
    return itemTexts(publicConfig.options).get(payload.optionId) ?? payload.optionId;
  }
  if (Array.isArray(payload.orderedIds)) {
    const items = itemTexts(publicConfig.items);
    return payload.orderedIds
      .map((id, i) => `${i + 1}) ${items.get(String(id)) ?? String(id)}`)
      .join("\n");
  }
  if (payload.pairs && typeof payload.pairs === "object") {
    const left = itemTexts(publicConfig.leftItems);
    const right = itemTexts(publicConfig.rightItems);
    return Object.entries(payload.pairs)
      .map(([l, r]) => `${left.get(l) ?? l} → ${right.get(String(r)) ?? String(r)}`)
      .join("\n");
  }
  return JSON.stringify(payload);
}

export function parseExplainableFeedback(raw: string): ExplainableFeedbackDTO {
  const obj = safeParseJsonObject(raw);
  return {
    summary: typeof obj.summary === "string" ? obj.summary : "",
    depthBand:
      obj.depthBand === "off_topic" ||
      obj.depthBand === "generic" ||
      obj.depthBand === "specific" ||
      obj.depthBand === "in_depth"
        ? obj.depthBand
        : undefined,
    qualityScore: typeof obj.qualityScore === "number" ? obj.qualityScore : 0,
    maxPoints: typeof obj.maxPoints === "number" ? obj.maxPoints : 100,
    hintMultiplier: typeof obj.hintMultiplier === "number" ? obj.hintMultiplier : 1,
    attemptMultiplier:
      typeof obj.attemptMultiplier === "number" ? obj.attemptMultiplier : undefined,
    pointsAwarded: typeof obj.pointsAwarded === "number" ? obj.pointsAwarded : 0,
    criteriaScores: Array.isArray(obj.criteriaScores)
      ? (obj.criteriaScores as ExplainableFeedbackDTO["criteriaScores"])
      : undefined,
    improvementTip:
      typeof obj.improvementTip === "string" ? obj.improvementTip : undefined,
    explanationOnSolve:
      typeof obj.explanationOnSolve === "string" ? obj.explanationOnSolve : undefined,
    moduleNote:
      obj.moduleNote && typeof obj.moduleNote === "object"
        ? (obj.moduleNote as ExplainableFeedbackDTO["moduleNote"])
        : undefined,
    isOffSyllabus: obj.isOffSyllabus === true ? true : undefined,
    injection:
      obj.injection === "mixed" || obj.injection === "injection_only"
        ? obj.injection
        : undefined,
    isFreeRetry: obj.isFreeRetry === true ? true : undefined,
    isPendingReview:
      typeof obj.isPendingReview === "boolean" ? obj.isPendingReview : undefined,
    isOverridden:
      typeof obj.isOverridden === "boolean" ? obj.isOverridden : undefined,
    adminOverrideNote:
      typeof obj.adminOverrideNote === "string" ? obj.adminOverrideNote : null,
  };
}

export function toPublicSessionDTO(row: SessionRow): PublicSessionDTO {
  return {
    id: row.id,
    name: row.name,
    joinCode: row.joinCode,
    status: row.status,
    returnRoomLocation: row.returnRoomLocation,
    playerDurationMinutes: row.playerDurationMinutes,
    walkBackBufferMinutes: row.walkBackBufferMinutes,
    returnByAt: row.returnByAt,
    hardPlayCutoffAt: row.hardPlayCutoffAt,
    scoringConfig: parseScoringConfig(row.scoringConfigJson),
    endedAt: row.endedAt,
  };
}

export function toPublicPlayerDTO(row: PlayerRow): PublicPlayerDTO {
  return {
    id: row.id,
    sessionId: row.sessionId,
    playerCode: row.playerCode,
    nickname: row.nickname,
    runStatus: row.runStatus,
    allocatedDurationMs: row.allocatedDurationMs,
    runStartedAt: row.runStartedAt,
    runEndsAt: row.runEndsAt,
    pausedAt: row.pausedAt,
    pausedRemainingMs: row.pausedRemainingMs,
    totalPausedMs: row.totalPausedMs,
    finishedAt: row.finishedAt,
    inWaitingRoom: row.inWaitingRoom,
    seededPoints: row.seededPoints,
    seededSolvedCount: row.seededSolvedCount,
    waitingRoomBonusPoints: row.waitingRoomBonusPoints,
    redeemedAt: row.redeemedAt,
    redeemedTierName: row.redeemedTierName,
    joinedAt: row.joinedAt,
  };
}

export function toRewardTierDTO(row: RewardTierRow): RewardTierDTO {
  return {
    id: row.id,
    tierName: row.tierName,
    description: row.description,
    badgeColor: row.badgeColor,
    priority: row.priority,
    minPoints: row.minPoints,
    minCluesSolved: row.minCluesSolved,
    maxAiAssistedClues: row.maxAiAssistedClues,
    isActive: row.isActive,
  };
}

export function toAdminBoothDTO(
  row: BoothRow,
  questionCount = 0,
  activeQuestionCount = 0
): AdminBoothDTO {
  return {
    id: row.id,
    courseCode: row.courseCode,
    courseName: row.courseName,
    jaeRange: row.jaeRange,
    courseUrl: row.courseUrl,
    title: row.title,
    locationHint: row.locationHint,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    questionCount,
    activeQuestionCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toAdminQuestionDTO(
  row: QuestionRow,
  booth?: { title: string; courseCode: string }
): AdminQuestionDTO {
  return {
    id: row.id,
    boothId: row.boothId,
    boothTitle: booth?.title,
    courseCode: booth?.courseCode,
    variantLabel: row.variantLabel,
    promptTitle: row.promptTitle,
    narrativeText: row.narrativeText,
    imageUrl: row.imageUrl,
    questionType: row.questionType,
    maxPoints: row.maxPoints,
    publicConfig: safeParseJsonObject(row.publicConfigJson),
    secretConfig: safeParseJsonObject(row.secretConfigJson),
    aiHintContext: row.aiHintContext,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function pickDefaultSession(allSessions: SessionRow[]): SessionRow | null {
  if (allSessions.length === 0) return null;
  const rank: Record<SessionRow["status"], number> = {
    active: 3,
    ended: 2,
    draft: 1,
  };

  const sorted = [...allSessions].sort((a, b) => {
    const diff = rank[b.status] - rank[a.status];
    if (diff !== 0) return diff;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return b.createdAt - a.createdAt;
  });

  return sorted[0] ?? null;
}

export function buildAdminPlayerSummary(args: {
  player: PlayerRow;
  session: SessionRow;
  assignments: PlayerAssignmentRow[];
  submissions: SubmissionRow[];
  aiHintQuestionIds: Set<string>;
  tiers: RewardTierDTO[];
  serverNow: number;
}): AdminPlayerSummaryDTO {
  const { player, session, assignments, submissions: playerSubs, aiHintQuestionIds, tiers, serverNow } = args;
  const scoringConfig = parseScoringConfig(session.scoringConfigJson);

  const scoreBreakdown = computePlayerScoreBreakdown({
    player,
    assignments: assignments.map((a) => ({
      assignmentId: a.id,
      questionId: a.questionId,
      isExcludedByRescue: a.isExcludedByRescue,
    })),
    submissions: playerSubs.map((s) => ({
      assignmentId: s.assignmentId,
      gradingStatus: s.gradingStatus,
      isCorrect: s.isCorrect,
      qualityScore: s.qualityScore,
      pointsAwarded: s.pointsAwarded,
      adminOverridePoints: s.adminOverridePoints,
      beforeCutoff: s.beforeCutoff,
    })),
    aiHintQuestionIds,
    scoringConfig,
    serverNow,
  });

  const tierEval = evaluatePlayerTier({
    totalPoints: scoreBreakdown.totalPoints,
    solvedBeforeCutoffCount: scoreBreakdown.solvedBeforeCutoffCount,
    aiAssistedCluesCount: scoreBreakdown.aiAssistedCluesCount,
    tiers,
  });

  const remainingMs = computePersonalRemainingMs({
    runStatus: player.runStatus,
    runEndsAt: player.runEndsAt,
    pausedRemainingMs: player.pausedRemainingMs,
    allocatedDurationMs: player.allocatedDurationMs,
    serverNow,
  });

  return {
    id: player.id,
    sessionId: player.sessionId,
    playerCode: player.playerCode,
    nickname: player.nickname,
    runStatus: player.runStatus,
    allocatedDurationMs: player.allocatedDurationMs,
    remainingMs,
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
    supersededFromPlayerId: player.supersededFromPlayerId,
    rescueReason: player.rescueReason,
    solvedCount: scoreBreakdown.solvedBeforeCutoffCount,
    totalAssignedBooths: scoreBreakdown.totalAssignedBooths,
    totalPoints: scoreBreakdown.totalPoints,
    aiAssistedCluesCount: scoreBreakdown.aiAssistedCluesCount,
    currentTierName: tierEval.currentTier?.tierName ?? null,
    redeemedAt: player.redeemedAt,
    redeemedTierName: player.redeemedTierName,
    joinedAt: player.joinedAt,
    lastSeenAt: player.lastSeenAt,
  };
}

export async function buildAdminPlayerSummaryById(
  playerId: string,
  now = Date.now(),
  executor: DbExecutor = db
): Promise<AdminPlayerSummaryDTO | null> {
  const [playerRow] = await executor
    .select()
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  if (!playerRow) return null;

  const [sessionRows, assignmentRows, subRows, hintRows, tierRawRows] = await Promise.all([
    executor.select().from(sessions).where(eq(sessions.id, playerRow.sessionId)).limit(1),
    executor
      .select()
      .from(playerAssignments)
      .where(eq(playerAssignments.playerId, playerRow.id))
      .orderBy(asc(playerAssignments.displayOrder)),
    executor.select().from(submissions).where(eq(submissions.playerId, playerRow.id)),
    executor.select().from(aiHintUsages).where(eq(aiHintUsages.playerId, playerRow.id)),
    executor.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
  ]);

  const sessionRow = sessionRows[0];
  if (!sessionRow) return null;

  return buildAdminPlayerSummary({
    player: playerRow,
    session: sessionRow,
    assignments: assignmentRows,
    submissions: subRows,
    aiHintQuestionIds: new Set(hintRows.map((h) => h.questionId)),
    tiers: tierRawRows.map(toRewardTierDTO),
    serverNow: now,
  });
}

export async function buildVerifyLookupForPlayer(
  playerId: string,
  now = Date.now(),
  executor: DbExecutor = db
): Promise<(VerifyLookupDTO & { redeemedByNote: string | null }) | null> {
  const [playerRow] = await executor
    .select()
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  if (!playerRow) return null;

  const [
    sessionRows,
    assignmentRows,
    boothRows,
    questionRows,
    tierRawRows,
    playerSubmissions,
    hintRows,
  ] = await Promise.all([
    executor
      .select()
      .from(sessions)
      .where(eq(sessions.id, playerRow.sessionId))
      .limit(1),
    executor
      .select()
      .from(playerAssignments)
      .where(eq(playerAssignments.playerId, playerRow.id))
      .orderBy(asc(playerAssignments.displayOrder)),
    executor.select().from(booths),
    executor.select().from(questions),
    executor.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
    executor
      .select()
      .from(submissions)
      .where(eq(submissions.playerId, playerRow.id)),
    executor
      .select()
      .from(aiHintUsages)
      .where(eq(aiHintUsages.playerId, playerRow.id)),
  ]);

  const sessionRow = sessionRows[0];
  if (!sessionRow) return null;

  const scoringConfig = parseScoringConfig(sessionRow.scoringConfigJson);
  const tierRows = tierRawRows.map(toRewardTierDTO);
  const hintQuestionIds = new Set(hintRows.map((h) => h.questionId));
  const boothMap = new Map(boothRows.map((b) => [b.id, b]));
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  const scoreBreakdown = computePlayerScoreBreakdown({
    player: playerRow,
    assignments: assignmentRows.map((a) => ({
      assignmentId: a.id,
      questionId: a.questionId,
      isExcludedByRescue: a.isExcludedByRescue,
    })),
    submissions: playerSubmissions.map((s) => ({
      assignmentId: s.assignmentId,
      gradingStatus: s.gradingStatus,
      isCorrect: s.isCorrect,
      qualityScore: s.qualityScore,
      pointsAwarded: s.pointsAwarded,
      adminOverridePoints: s.adminOverridePoints,
      beforeCutoff: s.beforeCutoff,
    })),
    aiHintQuestionIds: hintQuestionIds,
    scoringConfig,
    serverNow: now,
  });

  const tierEvaluation = evaluatePlayerTier({
    totalPoints: scoreBreakdown.totalPoints,
    solvedBeforeCutoffCount: scoreBreakdown.solvedBeforeCutoffCount,
    aiAssistedCluesCount: scoreBreakdown.aiAssistedCluesCount,
    tiers: tierRows,
  });

  let eligibilityStatus: VerifyLookupDTO["eligibilityStatus"] = "NOT_ELIGIBLE";
  if (playerRow.runStatus === "superseded") {
    eligibilityStatus = "SUPERSEDED";
  } else if (playerRow.redeemedAt !== null) {
    eligibilityStatus = "ALREADY_CLAIMED";
  } else if (tierEvaluation.isEligibleForAnyTier) {
    eligibilityStatus = "ELIGIBLE";
  }

  const subsByAssignment = new Map<string, SubmissionRow[]>();
  for (const sub of playerSubmissions) {
    const list = subsByAssignment.get(sub.assignmentId);
    if (list) list.push(sub);
    else subsByAssignment.set(sub.assignmentId, [sub]);
  }

  const assignmentStatuses: VerifyPlayerAssignmentStatusDTO[] = assignmentRows.map((asg) => {
    const booth = boothMap.get(asg.boothId);
    const question = questionMap.get(asg.questionId);
    const asgSubs = subsByAssignment.get(asg.id) ?? [];

    let bestPoints = 0;
    let isSolved = false;
    let solvedBeforeCutoff = false;
    let solvedAt: number | null = null;
    let latestGradingStatus: VerifyPlayerAssignmentStatusDTO["gradingStatus"] = null;
    let latestSubCreatedAt = -1;

    for (const sub of asgSubs) {
      if (sub.createdAt >= latestSubCreatedAt) {
        latestSubCreatedAt = sub.createdAt;
        latestGradingStatus = sub.gradingStatus;
      }

      const effectivePoints =
        sub.gradingStatus === "overridden" && sub.adminOverridePoints !== null
          ? Math.max(0, sub.adminOverridePoints)
          : Math.max(0, sub.pointsAwarded);
      if (effectivePoints > bestPoints) {
        bestPoints = effectivePoints;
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
        if (solvedAt === null || sub.createdAt < solvedAt) {
          solvedAt = sub.createdAt;
        }
        if (sub.beforeCutoff) {
          solvedBeforeCutoff = true;
        }
      }
    }

    return {
      assignmentId: asg.id,
      boothId: asg.boothId,
      courseCode: booth?.courseCode ?? "—",
      boothTitle: booth?.title ?? asg.boothId,
      questionId: asg.questionId,
      promptTitle: question?.promptTitle ?? asg.questionId,
      isExcludedByRescue: asg.isExcludedByRescue,
      isSolved,
      solvedBeforeCutoff,
      usedAiHint: hintQuestionIds.has(asg.questionId),
      pointsAwarded: bestPoints,
      gradingStatus: latestGradingStatus,
      solvedAt,
    };
  });

  return {
    serverNow: now,
    session: toPublicSessionDTO(sessionRow),
    player: toPublicPlayerDTO(playerRow),
    scoreBreakdown,
    tierEvaluation,
    eligibilityStatus,
    assignments: assignmentStatuses,
    redeemedByNote: playerRow.redeemedByNote,
  };
}

export async function computeSessionStats(
  sessionId: string,
  executor: DbExecutor = db
): Promise<SessionTelemetryDTO> {
  const [sessionPlayers, sessionSubmissions] = await Promise.all([
    executor
      .select({
        id: players.id,
        runStatus: players.runStatus,
        inWaitingRoom: players.inWaitingRoom,
        redeemedAt: players.redeemedAt,
      })
      .from(players)
      .where(eq(players.sessionId, sessionId)),
    executor
      .select({
        flagStatus: submissions.flagStatus,
        gradingStatus: submissions.gradingStatus,
      })
      .from(submissions)
      .where(eq(submissions.sessionId, sessionId)),
  ]);

  let notStartedCount = 0;
  let runningCount = 0;
  let pausedCount = 0;
  let endedCount = 0;
  let supersededCount = 0;
  let inWaitingRoomCount = 0;
  let redeemedCount = 0;

  for (const p of sessionPlayers) {
    if (p.runStatus === "not_started") notStartedCount += 1;
    else if (p.runStatus === "running") runningCount += 1;
    else if (p.runStatus === "paused") pausedCount += 1;
    else if (p.runStatus === "ended") endedCount += 1;
    else if (p.runStatus === "superseded") supersededCount += 1;

    if (p.inWaitingRoom && p.runStatus !== "superseded") inWaitingRoomCount += 1;
    if (p.redeemedAt !== null) redeemedCount += 1;
  }

  let flaggedCount = 0;
  let pendingReviewCount = 0;
  for (const s of sessionSubmissions) {
    if (s.flagStatus === "player_flagged" || s.flagStatus === "ai_low_confidence") {
      flaggedCount += 1;
    }
    if (s.gradingStatus === "pending_review") {
      pendingReviewCount += 1;
    }
  }

  return {
    totalPlayers: sessionPlayers.length,
    notStartedCount,
    runningCount,
    pausedCount,
    endedCount,
    supersededCount,
    inWaitingRoomCount,
    redeemedCount,
    flaggedCount,
    pendingReviewCount,
  };
}

function parsePartyGameConfig(raw: string): PartyGameConfig {
  const obj = safeParseJsonObject(raw);
  const parsed = partyGameConfigSchema.safeParse(obj);
  if (parsed.success) return parsed.data;
  return partyGameConfigSchema.parse({});
}

const PARTY_GAME_TITLES: Record<string, string> = {
  death_by_ai: "Death by AI: SIT Party Arena Edition",
  human_or_ai: "Human or AI? (Turing Bluff)",
};

export interface BuildActivePartyGameOptions {
  viewer?: "admin" | "public";
  viewerPlayerId?: string | null;
}

function getStringArrayFromUnknown(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

function getVotesMapFromUnknown(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export async function buildActivePartyGameForSession(
  sessionId: string,
  executor: DbExecutor = db,
  options: BuildActivePartyGameOptions = {}
): Promise<{
  activePartyGame: ActivePartyGameSummaryDTO | null;
  partyEntries: PartyEntryDTO[];
  myVotedTargetId: string | null;
}> {
  const viewer = options.viewer ?? "admin";
  const viewerPlayerId = options.viewerPlayerId ?? null;

  const [gameRow] = await executor
    .select()
    .from(partyGames)
    .where(and(eq(partyGames.sessionId, sessionId), eq(partyGames.status, "active")))
    .orderBy(desc(partyGames.createdAt))
    .limit(1);

  if (!gameRow) {
    return { activePartyGame: null, partyEntries: [], myVotedTargetId: null };
  }

  const rounds = await executor
    .select()
    .from(partyRounds)
    .where(eq(partyRounds.partyGameId, gameRow.id))
    .orderBy(desc(partyRounds.roundNumber));

  const currentRoundRow =
    rounds.find((r) => r.roundNumber === gameRow.currentRoundNumber) ?? rounds[0] ?? null;

  let entries: PartyEntryDTO[] = [];
  let currentRound: PartyRoundDTO | null = null;
  let myVotedTargetId: string | null = null;

  if (currentRoundRow) {
    const rawEntries = await executor
      .select()
      .from(partyEntries)
      .where(eq(partyEntries.partyRoundId, currentRoundRow.id))
      .orderBy(asc(partyEntries.createdAt));

    const playerIds = rawEntries.map((e) => e.playerId);
    const entryPlayers =
      playerIds.length > 0
        ? await executor
            .select({
              id: players.id,
              playerCode: players.playerCode,
              nickname: players.nickname,
            })
            .from(players)
            .where(inArray(players.id, playerIds))
        : [];
    const playerMap = new Map(entryPlayers.map((p) => [p.id, p]));

    const resultsObj = safeParseJsonObject(currentRoundRow.resultsJson);
    const hiddenSet = new Set(getStringArrayFromUnknown(resultsObj.hiddenEntryIds));
    const votesByPlayerId = getVotesMapFromUnknown(resultsObj.votesByPlayerId);

    if (viewerPlayerId) {
      myVotedTargetId = votesByPlayerId[viewerPlayerId] ?? null;
    }

    const mappedAll: PartyEntryDTO[] = rawEntries.map((e) => {
      const p = playerMap.get(e.playerId);
      const verdictObj = safeParseJsonObject(e.verdictJson);
      const flaggedUnsafe = verdictObj.flaggedUnsafe === true;
      const hiddenByHost = verdictObj.hiddenByHost === true;
      const safetyReason =
        typeof verdictObj.safetyReason === "string" && verdictObj.safetyReason.trim()
          ? verdictObj.safetyReason.trim()
          : undefined;
      const isHidden =
        hiddenSet.has(e.id) || hiddenByHost || (flaggedUnsafe && verdictObj.hiddenByHost !== false);
      if (isHidden) {
        hiddenSet.add(e.id);
      }

      if (viewerPlayerId && e.playerId === viewerPlayerId && !myVotedTargetId && e.votedForEntryId) {
        myVotedTargetId = e.votedForEntryId;
      }

      const rawPayload = safeParseJsonObject(e.payloadJson);
      const isPublicHiddenIdentity =
        viewer === "public" &&
        gameRow.gameSlug === "human_or_ai" &&
        currentRoundRow.phase !== "results" &&
        e.playerId !== viewerPlayerId;

      return {
        id: e.id,
        partyRoundId: e.partyRoundId,
        playerId: e.playerId,
        playerCode: p?.playerCode ?? "????",
        nickname: p?.nickname ?? "Explorer",
        payload: isPublicHiddenIdentity ? { submitted: true } : rawPayload,
        verdict:
          isPublicHiddenIdentity || Object.keys(verdictObj).length === 0
            ? null
            : verdictObj,
        votedForEntryId: e.votedForEntryId,
        voteCount: e.voteCount,
        createdAt: e.createdAt,
        moderation: {
          flaggedUnsafe,
          safetyReason,
          hiddenByHost: hiddenByHost || hiddenSet.has(e.id),
        },
      };
    });

    entries =
      viewer === "public"
        ? mappedAll.filter((e) => !hiddenSet.has(e.id))
        : mappedAll;

    const totalVoteCount =
      Object.keys(votesByPlayerId).length > 0
        ? Object.keys(votesByPlayerId).length
        : entries.reduce((sum, e) => sum + (e.votedForEntryId ? 1 : 0), 0);

    const safeScreenActive = resultsObj.safeScreenActive === true;
    const lineupPublishedToTv = resultsObj.lineupPublishedToTv === true;
    const rawLineup = Array.isArray(resultsObj.lineup)
      ? (resultsObj.lineup as Array<Record<string, unknown>>)
      : [];
    const leaderboard = Array.isArray(resultsObj.leaderboard)
      ? (resultsObj.leaderboard as PartyRoundDTO["results"]["leaderboard"])
      : undefined;

    let roundResults: PartyRoundDTO["results"];

    if (viewer === "admin") {
      roundResults = {
        verdicts: Array.isArray(resultsObj.verdicts)
          ? (resultsObj.verdicts as DeathByAiVerdict[])
          : undefined,
        spotlightEntryId:
          typeof resultsObj.spotlightEntryId === "string"
            ? resultsObj.spotlightEntryId
            : null,
        winnerEntryId:
          typeof resultsObj.winnerEntryId === "string" ? resultsObj.winnerEntryId : null,
        safeScreenActive,
        hiddenEntryIds: Array.from(hiddenSet),
        leaderboard,
        lineupPublishedToTv,
        lineup: rawLineup.map((card) => ({
          cardId: String(card.cardId ?? ""),
          slotLabel: String(card.slotLabel ?? ""),
          text: String(card.text ?? ""),
          voteCount: typeof card.voteCount === "number" ? card.voteCount : 0,
          isAi: card.isAi === true,
          entryId: typeof card.entryId === "string" ? card.entryId : null,
          playerId: typeof card.playerId === "string" ? card.playerId : null,
          playerCode: typeof card.playerCode === "string" ? card.playerCode : null,
          nickname: typeof card.nickname === "string" ? card.nickname : null,
        })),
        aiCardId: typeof resultsObj.aiCardId === "string" ? resultsObj.aiCardId : null,
        fooledPercent:
          typeof resultsObj.fooledPercent === "number" ? resultsObj.fooledPercent : null,
        detectivePlayerIds: getStringArrayFromUnknown(resultsObj.detectivePlayerIds),
        topBlufferCardId:
          typeof resultsObj.topBlufferCardId === "string"
            ? resultsObj.topBlufferCardId
            : null,
      };
    } else if (gameRow.gameSlug === "human_or_ai") {
      const isResultsPhase = currentRoundRow.phase === "results";
      const shouldShowLineup =
        isResultsPhase ||
        currentRoundRow.phase === "voting" ||
        (currentRoundRow.phase === "reveal" && lineupPublishedToTv);

      const sanitizedLineup = shouldShowLineup
        ? rawLineup.map((card) => {
            const isMine =
              Boolean(viewerPlayerId) &&
              typeof card.playerId === "string" &&
              card.playerId === viewerPlayerId;
            if (isResultsPhase) {
              return {
                cardId: String(card.cardId ?? ""),
                slotLabel: String(card.slotLabel ?? ""),
                text: String(card.text ?? ""),
                voteCount: typeof card.voteCount === "number" ? card.voteCount : 0,
                isMine,
                isAi: card.isAi === true,
                entryId: typeof card.entryId === "string" ? card.entryId : null,
                playerCode: typeof card.playerCode === "string" ? card.playerCode : null,
                nickname: typeof card.nickname === "string" ? card.nickname : null,
              };
            }
            return {
              cardId: String(card.cardId ?? ""),
              slotLabel: String(card.slotLabel ?? ""),
              text: String(card.text ?? ""),
              voteCount: typeof card.voteCount === "number" ? card.voteCount : 0,
              isMine,
            };
          })
        : [];

      roundResults = {
        safeScreenActive,
        lineupPublishedToTv,
        lineup: sanitizedLineup,
        myVotedTargetId,
        ...(isResultsPhase
          ? {
              aiCardId:
                typeof resultsObj.aiCardId === "string" ? resultsObj.aiCardId : null,
              fooledPercent:
                typeof resultsObj.fooledPercent === "number"
                  ? resultsObj.fooledPercent
                  : null,
              detectivePlayerIds: getStringArrayFromUnknown(resultsObj.detectivePlayerIds),
              topBlufferCardId:
                typeof resultsObj.topBlufferCardId === "string"
                  ? resultsObj.topBlufferCardId
                  : null,
              leaderboard,
            }
          : {}),
      };
    } else {
      const publicVerdicts = Array.isArray(resultsObj.verdicts)
        ? (resultsObj.verdicts as DeathByAiVerdict[]).filter(
            (v) => !hiddenSet.has(v.entryId) && v.flaggedUnsafe !== true
          )
        : undefined;
      const rawSpotlight =
        typeof resultsObj.spotlightEntryId === "string"
          ? resultsObj.spotlightEntryId
          : null;
      const rawWinner =
        typeof resultsObj.winnerEntryId === "string" ? resultsObj.winnerEntryId : null;
      roundResults = {
        verdicts: publicVerdicts,
        spotlightEntryId:
          rawSpotlight && !hiddenSet.has(rawSpotlight) ? rawSpotlight : null,
        winnerEntryId: rawWinner && !hiddenSet.has(rawWinner) ? rawWinner : null,
        safeScreenActive,
        leaderboard,
        myVotedTargetId,
      };
    }

    currentRound = {
      id: currentRoundRow.id,
      partyGameId: currentRoundRow.partyGameId,
      roundNumber: currentRoundRow.roundNumber,
      phase: currentRoundRow.phase,
      prompt: safeParseJsonObject(currentRoundRow.promptJson),
      results: roundResults,
      phaseEndsAt: currentRoundRow.phaseEndsAt,
      submissionCount: entries.length,
      totalVoteCount,
    };
  }

  return {
    activePartyGame: {
      id: gameRow.id,
      sessionId: gameRow.sessionId,
      gameSlug: gameRow.gameSlug,
      title: PARTY_GAME_TITLES[gameRow.gameSlug] ?? gameRow.gameSlug,
      status: gameRow.status,
      currentRoundNumber: gameRow.currentRoundNumber,
      config: parsePartyGameConfig(gameRow.configJson),
      currentRound,
    },
    partyEntries: entries,
    myVotedTargetId,
  };
}

export async function buildGradingQueueItemById(
  submissionId: string,
  executor: DbExecutor = db
): Promise<AdminGradingQueueItemDTO | null> {
  const [sub] = await executor
    .select()
    .from(submissions)
    .where(eq(submissions.id, submissionId))
    .limit(1);
  if (!sub) return null;

  const [sessionRows, playerRows, boothRows, questionRows] = await Promise.all([
    executor.select().from(sessions).where(eq(sessions.id, sub.sessionId)).limit(1),
    executor.select().from(players).where(eq(players.id, sub.playerId)).limit(1),
    executor.select().from(booths).where(eq(booths.id, sub.boothId)).limit(1),
    executor.select().from(questions).where(eq(questions.id, sub.questionId)).limit(1),
  ]);

  const sessionRow = sessionRows[0];
  const playerRow = playerRows[0];
  const boothRow = boothRows[0];
  const questionRow = questionRows[0];

  const auditRaw = safeParseJsonObject(sub.gradingAuditJson);
  const publicConfig = safeParseJsonObject(questionRow?.publicConfigJson ?? "{}");
  const submittedPayload = safeParseJsonObject(sub.submittedPayloadJson);

  return {
    submissionId: sub.id,
    sessionId: sub.sessionId,
    sessionName: sessionRow?.name ?? sub.sessionId,
    playerId: sub.playerId,
    playerCode: playerRow?.playerCode ?? "????",
    playerNickname: playerRow?.nickname ?? "Unknown",
    assignmentId: sub.assignmentId,
    boothId: sub.boothId,
    courseCode: boothRow?.courseCode ?? "—",
    boothTitle: boothRow?.title ?? sub.boothId,
    questionId: sub.questionId,
    promptTitle: questionRow?.promptTitle ?? sub.questionId,
    questionText: describeQuestion(questionRow?.narrativeText ?? "", publicConfig),
    answerText: describeAnswer(publicConfig, submittedPayload),
    questionType: questionRow?.questionType ?? "open_text",
    maxPoints: questionRow?.maxPoints ?? 100,
    attemptNumber: sub.attemptNumber,
    submittedPayload,
    gradingStatus: sub.gradingStatus,
    flagStatus: sub.flagStatus,
    playerFlagReason: sub.playerFlagReason,
    qualityScore: sub.qualityScore,
    pointsAwarded: sub.pointsAwarded,
    hintMultiplierApplied: sub.hintMultiplierApplied,
    explainableFeedback: parseExplainableFeedback(sub.explainableFeedbackJson),
    gradingAudit: auditRaw as unknown as GradingAuditDTO | Record<string, unknown>,
    adminOverridePoints: sub.adminOverridePoints,
    adminOverrideNote: sub.adminOverrideNote,
    createdAt: sub.createdAt,
  };
}

export function formatTimestampForFilename(ms = Date.now()): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
