import { and, asc, desc, eq, isNotNull, lt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  aiHintUsages,
  auditLogs,
  clues,
  players,
  rewardTiers,
  sessions,
  submissions,
  type ClueRow,
  type PlayerRow,
  type RewardTierRow,
  type SessionRow,
} from "@/db/schema";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import type {
  AdminClueDTO,
  PublicPlayerDTO,
  PublicSessionDTO,
  RewardTierDTO,
  StaffRole,
  VerifyLookupDTO,
  VerifyPlayerClueStatusDTO,
} from "@/types/api";

export type DbExecutor =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface SessionTelemetryDTO {
  totalJoined: number;
  activeSolvers: number;
  completedAllCount: number;
  aiHintsTriggered: number;
  redeemedCount: number;
  tierBreakdown: Record<string, number>;
}

export async function syncExpiredSessions(now = Date.now()): Promise<void> {
  const activeRows = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.status, "active"),
        isNotNull(sessions.endsAt),
        lt(sessions.endsAt, now - 1000)
      )
    );

  for (const row of activeRows) {
    const endedAtValue = row.endsAt ?? now;
    await db
      .update(sessions)
      .set({
        status: "ended",
        endedAt: endedAtValue,
        updatedAt: now,
      })
      .where(and(eq(sessions.id, row.id), eq(sessions.status, "active")));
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

export function toPublicSessionDTO(row: SessionRow): PublicSessionDTO {
  return {
    id: row.id,
    name: row.name,
    joinCode: row.joinCode,
    status: row.status,
    durationMinutes: row.durationMinutes,
    startedAt: row.startedAt,
    endsAt: row.endsAt,
    endedAt: row.endedAt,
  };
}

export function toPublicPlayerDTO(row: PlayerRow): PublicPlayerDTO {
  return {
    id: row.id,
    sessionId: row.sessionId,
    playerCode: row.playerCode,
    nickname: row.nickname,
    joinedAt: row.joinedAt,
    redeemedAt: row.redeemedAt,
    redeemedTierName: row.redeemedTierName,
  };
}

export function toRewardTierDTO(row: RewardTierRow): RewardTierDTO {
  return {
    id: row.id,
    tierName: row.tierName,
    description: row.description,
    badgeColor: row.badgeColor,
    priority: row.priority,
    minCluesSolved: row.minCluesSolved,
    maxAiAssistedClues: row.maxAiAssistedClues,
    isActive: row.isActive,
  };
}

export function toAdminClueDTO(row: ClueRow): AdminClueDTO {
  return {
    id: row.id,
    courseCode: row.courseCode,
    courseName: row.courseName,
    jaeRange: row.jaeRange,
    courseUrl: row.courseUrl,
    title: row.title,
    locationHint: row.locationHint,
    narrativeText: row.narrativeText,
    imageUrl: row.imageUrl,
    clueType: row.clueType,
    publicConfig: safeParseJsonObject(row.publicConfigJson),
    secretConfig: safeParseJsonObject(row.secretConfigJson),
    aiHintContext: row.aiHintContext,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function pickDefaultSession(allSessions: SessionRow[]): SessionRow | null {
  if (allSessions.length === 0) return null;
  const rank: Record<SessionRow["status"], number> = {
    active: 4,
    ended: 3,
    lobby: 2,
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

  const [sessionRows, activeClues, tierRawRows, playerSubmissions, hintRows] =
    await Promise.all([
      executor
        .select()
        .from(sessions)
        .where(eq(sessions.id, playerRow.sessionId))
        .limit(1),
      executor
        .select()
        .from(clues)
        .where(eq(clues.isActive, true))
        .orderBy(asc(clues.sortOrder), asc(clues.createdAt)),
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

  const tierRows = tierRawRows.map(toRewardTierDTO);
  const hintClueIds = new Set(hintRows.map((h) => h.clueId));
  const solvedBeforeCutoffIds = new Set<string>();
  const latestCorrectAtByClue = new Map<string, number>();
  const solvedAnyByClue = new Set<string>();

  for (const sub of playerSubmissions) {
    if (!sub.isCorrect) continue;
    solvedAnyByClue.add(sub.clueId);
    const prev = latestCorrectAtByClue.get(sub.clueId);
    if (prev === undefined || sub.createdAt < prev) {
      latestCorrectAtByClue.set(sub.clueId, sub.createdAt);
    }
    if (sub.beforeCutoff) {
      solvedBeforeCutoffIds.add(sub.clueId);
    }
  }

  const solvedBeforeCutoffCount = solvedBeforeCutoffIds.size;
  const aiAssistedCluesCount = hintClueIds.size;

  const tierEvaluation = evaluatePlayerTier({
    solvedBeforeCutoffCount,
    aiAssistedCluesCount,
    tiers: tierRows,
  });

  let eligibilityStatus: VerifyLookupDTO["eligibilityStatus"] = "NOT_ELIGIBLE";
  if (playerRow.redeemedAt !== null) {
    eligibilityStatus = "ALREADY_CLAIMED";
  } else if (tierEvaluation.isEligibleForAnyTier) {
    eligibilityStatus = "ELIGIBLE";
  }

  const clueBreakdown: VerifyPlayerClueStatusDTO[] = activeClues.map((clue) => ({
    clueId: clue.id,
    courseCode: clue.courseCode,
    title: clue.title,
    isSolved: solvedAnyByClue.has(clue.id),
    solvedBeforeCutoff: solvedBeforeCutoffIds.has(clue.id),
    usedAiHint: hintClueIds.has(clue.id),
    solvedAt: latestCorrectAtByClue.get(clue.id) ?? null,
  }));

  return {
    serverNow: now,
    session: toPublicSessionDTO(sessionRow),
    player: toPublicPlayerDTO(playerRow),
    solvedBeforeCutoffCount,
    totalActiveClues: activeClues.length,
    aiAssistedCluesCount,
    tierEvaluation,
    eligibilityStatus,
    clues: clueBreakdown,
    redeemedByNote: playerRow.redeemedByNote,
  };
}

export async function computeSessionStats(sessionId: string): Promise<{
  playerCount: number;
  redeemedCount: number;
  solvedSubmissionCount: number;
  telemetry: SessionTelemetryDTO;
}> {
  const [sessionPlayers, activeCluesRows, tierRawRows, sessionSubmissions, sessionHints] =
    await Promise.all([
      db.select().from(players).where(eq(players.sessionId, sessionId)),
      db.select({ id: clues.id }).from(clues).where(eq(clues.isActive, true)),
      db.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
      db.select().from(submissions).where(eq(submissions.sessionId, sessionId)),
      db.select().from(aiHintUsages).where(eq(aiHintUsages.sessionId, sessionId)),
    ]);

  const activeCluesCount = activeCluesRows.length;
  const tierRows = tierRawRows.map(toRewardTierDTO);

  const solvedBeforeCutoffByPlayer = new Map<string, Set<string>>();
  const distinctCorrectPairs = new Set<string>();

  for (const sub of sessionSubmissions) {
    if (!sub.isCorrect || !sub.beforeCutoff) continue;
    distinctCorrectPairs.add(`${sub.playerId}::${sub.clueId}`);
    let set = solvedBeforeCutoffByPlayer.get(sub.playerId);
    if (!set) {
      set = new Set<string>();
      solvedBeforeCutoffByPlayer.set(sub.playerId, set);
    }
    set.add(sub.clueId);
  }

  const hintsByPlayer = new Map<string, Set<string>>();
  for (const hint of sessionHints) {
    let set = hintsByPlayer.get(hint.playerId);
    if (!set) {
      set = new Set<string>();
      hintsByPlayer.set(hint.playerId, set);
    }
    set.add(hint.clueId);
  }

  let redeemedCount = 0;
  let activeSolvers = 0;
  let completedAllCount = 0;
  const tierBreakdown: Record<string, number> = {};

  for (const player of sessionPlayers) {
    if (player.redeemedAt !== null) {
      redeemedCount += 1;
    }

    const solvedCount = solvedBeforeCutoffByPlayer.get(player.id)?.size ?? 0;
    const aiCount = hintsByPlayer.get(player.id)?.size ?? 0;

    if (solvedCount > 0) {
      activeSolvers += 1;
    }
    if (activeCluesCount > 0 && solvedCount >= activeCluesCount) {
      completedAllCount += 1;
    }

    const evaluation = evaluatePlayerTier({
      solvedBeforeCutoffCount: solvedCount,
      aiAssistedCluesCount: aiCount,
      tiers: tierRows,
    });

    const tierLabel = evaluation.currentTier?.tierName ?? "No Tier Yet";
    tierBreakdown[tierLabel] = (tierBreakdown[tierLabel] ?? 0) + 1;
  }

  return {
    playerCount: sessionPlayers.length,
    redeemedCount,
    solvedSubmissionCount: distinctCorrectPairs.size,
    telemetry: {
      totalJoined: sessionPlayers.length,
      activeSolvers,
      completedAllCount,
      aiHintsTriggered: sessionHints.length,
      redeemedCount,
      tierBreakdown,
    },
  };
}

export function formatTimestampForFilename(ms = Date.now()): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
