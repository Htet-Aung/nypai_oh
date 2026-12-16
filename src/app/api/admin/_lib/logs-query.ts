import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  aiHintUsages,
  aiMessages,
  auditLogs,
  booths,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  sessions,
  submissions,
  type PlayerAssignmentRow,
  type SubmissionRow,
} from "@/db/schema";
import { computePlayerScoreBreakdown } from "@/lib/game/scoring-engine";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import { parseScoringConfig } from "@/types/question";
import type {
  AdminAiMessageLogDTO,
  AdminAuditLogDTO,
  AdminParticipantLogDTO,
  AdminSubmissionLogDTO,
} from "@/types/api";
import { toRewardTierDTO } from "@/app/api/admin/_lib/helpers";

export type LogTab = "participants" | "submissions" | "ai" | "audit";

export async function queryParticipantsLog(
  sessionId?: string | null,
  search?: string,
  now = Date.now()
): Promise<AdminParticipantLogDTO[]> {
  const sessionFilter = sessionId && sessionId !== "all" ? sessionId : null;

  const [allSessions, playerRows, assignmentRows, tierRawRows, subRows, hintRows] =
    await Promise.all([
      db.select().from(sessions),
      sessionFilter
        ? db
            .select()
            .from(players)
            .where(eq(players.sessionId, sessionFilter))
            .orderBy(desc(players.joinedAt))
        : db.select().from(players).orderBy(desc(players.joinedAt)),
      sessionFilter
        ? db
            .select()
            .from(playerAssignments)
            .where(eq(playerAssignments.sessionId, sessionFilter))
        : db.select().from(playerAssignments),
      db.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
      sessionFilter
        ? db.select().from(submissions).where(eq(submissions.sessionId, sessionFilter))
        : db.select().from(submissions),
      sessionFilter
        ? db.select().from(aiHintUsages).where(eq(aiHintUsages.sessionId, sessionFilter))
        : db.select().from(aiHintUsages),
    ]);

  const sessionMap = new Map(allSessions.map((s) => [s.id, s]));
  const tierRows = tierRawRows.map(toRewardTierDTO);

  const assignmentsByPlayer = new Map<string, PlayerAssignmentRow[]>();
  for (const asg of assignmentRows) {
    const list = assignmentsByPlayer.get(asg.playerId);
    if (list) list.push(asg);
    else assignmentsByPlayer.set(asg.playerId, [asg]);
  }

  const subsByPlayer = new Map<string, SubmissionRow[]>();
  for (const sub of subRows) {
    const list = subsByPlayer.get(sub.playerId);
    if (list) list.push(sub);
    else subsByPlayer.set(sub.playerId, [sub]);
  }

  const hintsByPlayer = new Map<string, Set<string>>();
  for (const hint of hintRows) {
    let set = hintsByPlayer.get(hint.playerId);
    if (!set) {
      set = new Set<string>();
      hintsByPlayer.set(hint.playerId, set);
    }
    set.add(hint.questionId);
  }

  let items: AdminParticipantLogDTO[] = playerRows.map((p) => {
    const sessionRow = sessionMap.get(p.sessionId);
    const scoringConfig = parseScoringConfig(sessionRow?.scoringConfigJson ?? "{}");
    const playerAsgs = assignmentsByPlayer.get(p.id) ?? [];
    const playerSubs = subsByPlayer.get(p.id) ?? [];
    const aiHintQuestionIds = hintsByPlayer.get(p.id) ?? new Set<string>();

    const breakdown = computePlayerScoreBreakdown({
      player: p,
      assignments: playerAsgs.map((a) => ({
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
      serverNow: now,
    });

    const tierEval = evaluatePlayerTier({
      totalPoints: breakdown.totalPoints,
      solvedBeforeCutoffCount: breakdown.solvedBeforeCutoffCount,
      aiAssistedCluesCount: breakdown.aiAssistedCluesCount,
      tiers: tierRows,
    });

    return {
      playerId: p.id,
      sessionId: p.sessionId,
      sessionName: sessionRow?.name ?? p.sessionId,
      playerCode: p.playerCode,
      nickname: p.nickname,
      runStatus: p.runStatus,
      solvedBeforeCutoffCount: breakdown.solvedBeforeCutoffCount,
      totalPoints: breakdown.totalPoints,
      aiAssistedCluesCount: breakdown.aiAssistedCluesCount,
      currentTierName: tierEval.currentTier?.tierName ?? null,
      seededPoints: p.seededPoints,
      seededSolvedCount: p.seededSolvedCount,
      inWaitingRoom: p.inWaitingRoom,
      joinedAt: p.joinedAt,
      lastSeenAt: p.lastSeenAt,
      finishedAt: p.finishedAt,
      redeemedAt: p.redeemedAt,
      redeemedTierName: p.redeemedTierName,
    };
  });

  const q = search?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        item.playerCode.toLowerCase().includes(q) ||
        item.nickname.toLowerCase().includes(q) ||
        item.sessionName.toLowerCase().includes(q) ||
        item.runStatus.toLowerCase().includes(q) ||
        (item.currentTierName?.toLowerCase().includes(q) ?? false)
    );
  }

  return items;
}

export async function querySubmissionsLog(
  sessionId?: string | null,
  search?: string
): Promise<AdminSubmissionLogDTO[]> {
  const sessionFilter = sessionId && sessionId !== "all" ? sessionId : null;

  const [subRows, playerRows, boothRows, questionRows] = await Promise.all([
    sessionFilter
      ? db
          .select()
          .from(submissions)
          .where(eq(submissions.sessionId, sessionFilter))
          .orderBy(desc(submissions.createdAt))
      : db.select().from(submissions).orderBy(desc(submissions.createdAt)),
    db
      .select({ id: players.id, playerCode: players.playerCode, nickname: players.nickname })
      .from(players),
    db
      .select({ id: booths.id, courseCode: booths.courseCode, title: booths.title })
      .from(booths),
    db
      .select({
        id: questions.id,
        promptTitle: questions.promptTitle,
        questionType: questions.questionType,
      })
      .from(questions),
  ]);

  const playerMap = new Map(playerRows.map((p) => [p.id, p]));
  const boothMap = new Map(boothRows.map((b) => [b.id, b]));
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  let items: AdminSubmissionLogDTO[] = subRows.map((s) => {
    const player = playerMap.get(s.playerId);
    const booth = boothMap.get(s.boothId);
    const question = questionMap.get(s.questionId);
    return {
      id: s.id,
      sessionId: s.sessionId,
      playerCode: player?.playerCode ?? "????",
      playerNickname: player?.nickname ?? "Unknown",
      boothId: s.boothId,
      courseCode: booth?.courseCode ?? "—",
      questionId: s.questionId,
      promptTitle: question?.promptTitle ?? s.questionId,
      questionType: question?.questionType ?? "open_text",
      attemptNumber: s.attemptNumber,
      submittedPayloadJson: s.submittedPayloadJson,
      gradingStatus: s.gradingStatus,
      flagStatus: s.flagStatus,
      isCorrect: s.isCorrect,
      qualityScore: s.qualityScore,
      pointsAwarded: s.pointsAwarded,
      hintMultiplierApplied: s.hintMultiplierApplied,
      explainableFeedbackJson: s.explainableFeedbackJson,
      gradingAuditJson: s.gradingAuditJson,
      adminOverridePoints: s.adminOverridePoints,
      adminOverrideNote: s.adminOverrideNote,
      beforeCutoff: s.beforeCutoff,
      createdAt: s.createdAt,
    };
  });

  const q = search?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        item.playerCode.toLowerCase().includes(q) ||
        item.playerNickname.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.promptTitle.toLowerCase().includes(q) ||
        item.questionType.toLowerCase().includes(q) ||
        item.gradingStatus.toLowerCase().includes(q) ||
        item.flagStatus.toLowerCase().includes(q) ||
        item.submittedPayloadJson.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function queryAiMessagesLog(
  sessionId?: string | null,
  search?: string
): Promise<AdminAiMessageLogDTO[]> {
  const sessionFilter = sessionId && sessionId !== "all" ? sessionId : null;

  const [msgRows, playerRows, boothRows, questionRows] = await Promise.all([
    sessionFilter
      ? db
          .select()
          .from(aiMessages)
          .where(eq(aiMessages.sessionId, sessionFilter))
          .orderBy(desc(aiMessages.createdAt))
      : db.select().from(aiMessages).orderBy(desc(aiMessages.createdAt)),
    db
      .select({ id: players.id, playerCode: players.playerCode, nickname: players.nickname })
      .from(players),
    db.select({ id: booths.id, courseCode: booths.courseCode }).from(booths),
    db
      .select({ id: questions.id, boothId: questions.boothId })
      .from(questions),
  ]);

  const playerMap = new Map(playerRows.map((p) => [p.id, p]));
  const boothMap = new Map(boothRows.map((b) => [b.id, b]));
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  let items: AdminAiMessageLogDTO[] = msgRows.map((m) => {
    const player = m.playerId ? playerMap.get(m.playerId) : undefined;
    const question = m.questionId ? questionMap.get(m.questionId) : undefined;
    const booth = question ? boothMap.get(question.boothId) : undefined;
    return {
      id: m.id,
      sessionId: m.sessionId,
      playerCode: player?.playerCode ?? null,
      playerNickname: player?.nickname ?? null,
      questionId: m.questionId,
      courseCode: booth?.courseCode ?? null,
      channel: m.channel,
      role: m.role,
      content: m.content,
      latencyMs: m.latencyMs,
      createdAt: m.createdAt,
    };
  });

  const q = search?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        (item.playerCode?.toLowerCase().includes(q) ?? false) ||
        (item.playerNickname?.toLowerCase().includes(q) ?? false) ||
        (item.courseCode?.toLowerCase().includes(q) ?? false) ||
        item.content.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function queryAuditLog(
  sessionId?: string | null,
  search?: string
): Promise<AdminAuditLogDTO[]> {
  const sessionFilter = sessionId && sessionId !== "all" ? sessionId : null;

  const rows = sessionFilter
    ? await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.sessionId, sessionFilter))
        .orderBy(desc(auditLogs.createdAt))
    : await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt));

  let items: AdminAuditLogDTO[] = rows.map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    actorRole: r.actorRole,
    action: r.action,
    targetId: r.targetId,
    detailsJson: r.detailsJson,
    createdAt: r.createdAt,
  }));

  const q = search?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        item.action.toLowerCase().includes(q) ||
        item.actorRole.toLowerCase().includes(q) ||
        (item.targetId?.toLowerCase().includes(q) ?? false) ||
        item.detailsJson.toLowerCase().includes(q)
    );
  }

  return items;
}
