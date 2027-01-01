import { and, asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, playerAssignments, players, questions, sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { dealBoothAssignments } from "@/lib/game/assignment-dealer";
import { generatePlayerCode } from "@/lib/game/code-generator";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { RescuePlayerResponseDTO } from "@/types/api";
import {
  buildAdminPlayerSummaryById,
  syncExpiredPlayerRuns,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const rescuePlayerSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(2, "Nickname must be at least 2 characters")
    .max(24, "Nickname must be 24 characters or less"),
  remainingMinutes: z.coerce
    .number()
    .int()
    .min(1, "Remaining minutes must be at least 1")
    .max(180, "Remaining minutes cannot exceed 180"),
  seededPoints: z.coerce.number().int().min(0).max(50000).default(0),
  seededSolvedCount: z.coerce.number().int().min(0).max(50).default(0),
  excludedBoothIds: z.array(z.string().min(1)).optional().default([]),
  supersedePlayerId: z.string().trim().min(1).nullable().optional(),
  respectHardCutoff: z.boolean().optional().default(false),
  reason: z
    .string()
    .trim()
    .min(3, "Audit reason must be at least 3 characters")
    .max(300),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const now = Date.now();
  await syncExpiredPlayerRuns(now, db, sessionId);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = rescuePlayerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid rescue run request",
      400
    );
  }

  const {
    nickname,
    remainingMinutes,
    seededPoints,
    seededSolvedCount,
    excludedBoothIds,
    supersedePlayerId,
    respectHardCutoff,
    reason,
  } = parsed.data;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | {
        ok: true;
        newPlayerId: string;
        reconnectToken: string;
        supersededPlayerId: string | null;
        excludedBoothCount: number;
        assignedBoothCount: number;
      }
  > => {
    const [sessionRow] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);

    if (!sessionRow) {
      return {
        ok: false,
        code: "SESSION_NOT_FOUND",
        message: "Session not found",
        status: 404,
      };
    }

    if (sessionRow.status === "ended") {
      return {
        ok: false,
        code: "SESSION_ENDED",
        message: "Reopen the session before provisioning a rescue run",
        status: 400,
      };
    }

    let resolvedSupersededId: string | null = null;
    if (supersedePlayerId) {
      const [oldPlayer] = await tx
        .select()
        .from(players)
        .where(and(eq(players.id, supersedePlayerId), eq(players.sessionId, sessionId)))
        .limit(1);

      if (!oldPlayer) {
        return {
          ok: false,
          code: "PLAYER_NOT_FOUND",
          message: "Player to supersede was not found in this session",
          status: 404,
        };
      }

      if (oldPlayer.runStatus !== "superseded") {
        await tx
          .update(players)
          .set({
            runStatus: "superseded",
            finishedAt: oldPlayer.finishedAt ?? now,
          })
          .where(eq(players.id, oldPlayer.id));
      }
      resolvedSupersededId = oldPlayer.id;
    }

    const allocatedDurationMs = remainingMinutes * 60_000;
    const rawEndsAt = now + allocatedDurationMs;
    const runEndsAt =
      respectHardCutoff && sessionRow.hardPlayCutoffAt !== null
        ? Math.min(rawEndsAt, sessionRow.hardPlayCutoffAt)
        : rawEndsAt;

    if (respectHardCutoff && runEndsAt <= now) {
      return {
        ok: false,
        code: "PLAY_CUTOFF_PASSED",
        message:
          "Hard play cutoff has already passed. Uncheck 'Respect Hard Cutoff' to grant a custom rescue timer.",
        status: 400,
      };
    }

    const existingPlayers = await tx
      .select({ playerCode: players.playerCode })
      .from(players)
      .where(eq(players.sessionId, sessionId));
    const existingCodes = new Set(existingPlayers.map((p) => p.playerCode));
    const playerCode = generatePlayerCode(existingCodes);

    const newPlayerId = `ply_${nanoid(10)}`;
    const authToken = nanoid(32);
    const reconnectToken = nanoid(24);

    await tx.insert(players).values({
      id: newPlayerId,
      sessionId,
      playerCode,
      nickname,
      authToken,
      reconnectToken,
      runStatus: "running",
      allocatedDurationMs: Math.max(60_000, runEndsAt - now),
      runStartedAt: now,
      runEndsAt,
      pausedAt: null,
      pausedRemainingMs: null,
      totalPausedMs: 0,
      finishedAt: null,
      inWaitingRoom: false,
      seededPoints,
      seededSolvedCount,
      waitingRoomBonusPoints: 0,
      supersededFromPlayerId: resolvedSupersededId,
      rescueReason: reason,
      redeemedAt: null,
      redeemedTierName: null,
      redeemedByNote: null,
      joinedAt: now,
      lastSeenAt: now,
    });

    const [activeBooths, activeQuestions, existingAssignments] = await Promise.all([
      tx
        .select({
          id: booths.id,
          courseCode: booths.courseCode,
          sortOrder: booths.sortOrder,
          isActive: booths.isActive,
        })
        .from(booths)
        .where(eq(booths.isActive, true))
        .orderBy(asc(booths.sortOrder)),
      tx
        .select({
          id: questions.id,
          boothId: questions.boothId,
          isActive: questions.isActive,
        })
        .from(questions)
        .where(eq(questions.isActive, true)),
      tx
        .select({ questionId: playerAssignments.questionId })
        .from(playerAssignments)
        .where(eq(playerAssignments.sessionId, sessionId)),
    ]);

    const countMap = new Map<string, number>();
    for (const row of existingAssignments) {
      countMap.set(row.questionId, (countMap.get(row.questionId) ?? 0) + 1);
    }

    const dealt = dealBoothAssignments({
      booths: activeBooths,
      questions: activeQuestions,
      existingAssignmentCountsByQuestionId: countMap,
      seedKey: `${sessionId}:${newPlayerId}`,
      excludedBoothIds,
    });

    for (const item of dealt) {
      await tx.insert(playerAssignments).values({
        id: `asg_${nanoid(10)}`,
        sessionId,
        playerId: newPlayerId,
        boothId: item.boothId,
        questionId: item.questionId,
        displayOrder: item.displayOrder,
        isExcludedByRescue: item.isExcludedByRescue,
        createdAt: now,
      });
    }

    const excludedBoothCount = dealt.filter((d) => d.isExcludedByRescue).length;
    const assignedBoothCount = dealt.length - excludedBoothCount;

    await writeAuditLog(
      {
        sessionId,
        actorRole: auth.session.role,
        action: "PLAYER_RESCUE_RUN",
        targetId: newPlayerId,
        details: {
          playerCode,
          nickname,
          remainingMinutes,
          seededPoints,
          seededSolvedCount,
          excludedBoothIds,
          excludedBoothCount,
          assignedBoothCount,
          supersededPlayerId: resolvedSupersededId,
          respectHardCutoff,
          reason,
        },
        createdAt: now,
      },
      tx
    );

    return {
      ok: true,
      newPlayerId,
      reconnectToken,
      supersededPlayerId: resolvedSupersededId,
      excludedBoothCount,
      assignedBoothCount,
    };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const playerSummary = await buildAdminPlayerSummaryById(txResult.newPlayerId, now);
  if (!playerSummary) {
    return jsonError("INTERNAL_ERROR", "Failed to load rescued player summary", 500);
  }

  const recoverUrl = `/?recover=${encodeURIComponent(txResult.reconnectToken)}`;

  const payload: RescuePlayerResponseDTO & {
    recoverToken: string;
    excludedBoothCount: number;
    assignedBoothCount: number;
  } = {
    player: playerSummary,
    reconnectToken: txResult.reconnectToken,
    recoverToken: txResult.reconnectToken,
    recoverUrl,
    supersededPlayerId: txResult.supersededPlayerId,
    excludedBoothCount: txResult.excludedBoothCount,
    assignedBoothCount: txResult.assignedBoothCount,
  };

  return jsonOk(payload, { status: 201 });
}
