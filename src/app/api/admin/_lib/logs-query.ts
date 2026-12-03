import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  aiHintUsages,
  aiMessages,
  auditLogs,
  clues,
  players,
  rewardTiers,
  sessions,
  submissions,
} from "@/db/schema";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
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
  search?: string
): Promise<AdminParticipantLogDTO[]> {
  const sessionFilter = sessionId && sessionId !== "all" ? sessionId : null;

  const [allSessions, playerRows, tierRawRows, subRows, hintRows] = await Promise.all([
    db.select().from(sessions),
    sessionFilter
      ? db
          .select()
          .from(players)
          .where(eq(players.sessionId, sessionFilter))
          .orderBy(desc(players.joinedAt))
      : db.select().from(players).orderBy(desc(players.joinedAt)),
    db.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
    sessionFilter
      ? db.select().from(submissions).where(eq(submissions.sessionId, sessionFilter))
      : db.select().from(submissions),
    sessionFilter
      ? db.select().from(aiHintUsages).where(eq(aiHintUsages.sessionId, sessionFilter))
      : db.select().from(aiHintUsages),
  ]);

  const sessionNameMap = new Map(allSessions.map((s) => [s.id, s.name]));
  const tierRows = tierRawRows.map(toRewardTierDTO);

  const solvedCluesByPlayer = new Map<string, Set<string>>();
  const lastSolvedAtByPlayer = new Map<string, number>();

  for (const sub of subRows) {
    if (!sub.isCorrect) continue;
    const prevLast = lastSolvedAtByPlayer.get(sub.playerId);
    if (prevLast === undefined || sub.createdAt > prevLast) {
      lastSolvedAtByPlayer.set(sub.playerId, sub.createdAt);
    }
    if (!sub.beforeCutoff) continue;
    let set = solvedCluesByPlayer.get(sub.playerId);
    if (!set) {
      set = new Set<string>();
      solvedCluesByPlayer.set(sub.playerId, set);
    }
    set.add(sub.clueId);
  }

  const hintsByPlayer = new Map<string, Set<string>>();
  for (const hint of hintRows) {
    let set = hintsByPlayer.get(hint.playerId);
    if (!set) {
      set = new Set<string>();
      hintsByPlayer.set(hint.playerId, set);
    }
    set.add(hint.clueId);
  }

  let items: AdminParticipantLogDTO[] = playerRows.map((p) => {
    const solvedBeforeCutoffCount = solvedCluesByPlayer.get(p.id)?.size ?? 0;
    const aiAssistedCluesCount = hintsByPlayer.get(p.id)?.size ?? 0;
    const tierEval = evaluatePlayerTier({
      solvedBeforeCutoffCount,
      aiAssistedCluesCount,
      tiers: tierRows,
    });

    return {
      playerId: p.id,
      sessionId: p.sessionId,
      sessionName: sessionNameMap.get(p.sessionId) ?? p.sessionId,
      playerCode: p.playerCode,
      nickname: p.nickname,
      solvedBeforeCutoffCount,
      aiAssistedCluesCount,
      currentTierName: tierEval.currentTier?.tierName ?? null,
      joinedAt: p.joinedAt,
      lastSeenAt: p.lastSeenAt,
      lastSolvedAt: lastSolvedAtByPlayer.get(p.id) ?? null,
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

  const [subRows, playerRows, clueRows] = await Promise.all([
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
      .select({ id: clues.id, courseCode: clues.courseCode, title: clues.title })
      .from(clues),
  ]);

  const playerMap = new Map(playerRows.map((p) => [p.id, p]));
  const clueMap = new Map(clueRows.map((c) => [c.id, c]));

  let items: AdminSubmissionLogDTO[] = subRows.map((s) => {
    const player = playerMap.get(s.playerId);
    const clue = clueMap.get(s.clueId);
    return {
      id: s.id,
      sessionId: s.sessionId,
      playerCode: player?.playerCode ?? "????",
      playerNickname: player?.nickname ?? "Unknown",
      clueId: s.clueId,
      courseCode: clue?.courseCode ?? "—",
      clueTitle: clue?.title ?? s.clueId,
      attemptNumber: s.attemptNumber,
      submittedPayloadJson: s.submittedPayloadJson,
      isCorrect: s.isCorrect,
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
        item.clueTitle.toLowerCase().includes(q) ||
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

  const [msgRows, playerRows, clueRows] = await Promise.all([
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
    db.select({ id: clues.id, courseCode: clues.courseCode }).from(clues),
  ]);

  const playerMap = new Map(playerRows.map((p) => [p.id, p]));
  const clueMap = new Map(clueRows.map((c) => [c.id, c]));

  let items: AdminAiMessageLogDTO[] = msgRows.map((m) => {
    const player = playerMap.get(m.playerId);
    const clue = clueMap.get(m.clueId);
    return {
      id: m.id,
      sessionId: m.sessionId,
      playerCode: player?.playerCode ?? "????",
      playerNickname: player?.nickname ?? "Unknown",
      clueId: m.clueId,
      courseCode: clue?.courseCode ?? "—",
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
        item.playerCode.toLowerCase().includes(q) ||
        item.playerNickname.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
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
