import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players, sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import {
  computeAdjustTimerTransition,
  computePauseTransition,
  computeResumeTransition,
} from "@/lib/game/timer-engine";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  buildAdminPlayerSummaryById,
  syncExpiredPlayerRuns,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const timerActionSchema = z.object({
  action: z.enum(["pause", "resume", "adjust"]),
  deltaMinutes: z.coerce.number().int().min(-120).max(180).optional(),
  reason: z.string().trim().min(3, "Reason must be at least 3 characters").max(300),
  respectHardCutoff: z.boolean().optional().default(false),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ playerId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { playerId } = await context.params;
  const now = Date.now();
  await syncExpiredPlayerRuns(now);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = timerActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid timer action",
      400
    );
  }

  const { action, deltaMinutes, reason, respectHardCutoff } = parsed.data;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
  > => {
    const [playerRow] = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (!playerRow) {
      return {
        ok: false,
        code: "PLAYER_NOT_FOUND",
        message: "Player not found",
        status: 404,
      };
    }

    const [sessionRow] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.id, playerRow.sessionId))
      .limit(1);

    if (!sessionRow) {
      return {
        ok: false,
        code: "SESSION_NOT_FOUND",
        message: "Player session not found",
        status: 404,
      };
    }

    if (action === "pause") {
      const transition = computePauseTransition({
        runStatus: playerRow.runStatus,
        runEndsAt: playerRow.runEndsAt,
        now,
      });
      if (!transition.ok) {
        return {
          ok: false,
          code: transition.code,
          message: transition.message,
          status: 400,
        };
      }

      await tx
        .update(players)
        .set({
          runStatus: transition.runStatus,
          pausedAt: transition.pausedAt,
          pausedRemainingMs: transition.pausedRemainingMs,
        })
        .where(eq(players.id, playerId));

      await writeAuditLog(
        {
          sessionId: playerRow.sessionId,
          actorRole: auth.session.role,
          action: "PLAYER_PAUSE",
          targetId: playerRow.id,
          details: {
            playerCode: playerRow.playerCode,
            nickname: playerRow.nickname,
            pausedRemainingMs: transition.pausedRemainingMs,
            reason,
          },
          createdAt: now,
        },
        tx
      );

      return { ok: true };
    }

    if (action === "resume") {
      const transition = computeResumeTransition({
        runStatus: playerRow.runStatus,
        pausedAt: playerRow.pausedAt,
        pausedRemainingMs: playerRow.pausedRemainingMs,
        totalPausedMs: playerRow.totalPausedMs,
        hardPlayCutoffAt: sessionRow.hardPlayCutoffAt,
        respectHardCutoff,
        now,
      });
      if (!transition.ok) {
        return {
          ok: false,
          code: transition.code,
          message: transition.message,
          status: 400,
        };
      }

      await tx
        .update(players)
        .set({
          runStatus: transition.runStatus,
          pausedAt: transition.pausedAt,
          pausedRemainingMs: transition.pausedRemainingMs,
          totalPausedMs: transition.totalPausedMs,
          runEndsAt: transition.runEndsAt,
        })
        .where(eq(players.id, playerId));

      await writeAuditLog(
        {
          sessionId: playerRow.sessionId,
          actorRole: auth.session.role,
          action: "PLAYER_RESUME",
          targetId: playerRow.id,
          details: {
            playerCode: playerRow.playerCode,
            nickname: playerRow.nickname,
            runEndsAt: transition.runEndsAt,
            totalPausedMs: transition.totalPausedMs,
            respectHardCutoff,
            reason,
          },
          createdAt: now,
        },
        tx
      );

      return { ok: true };
    }

    // action === "adjust"
    if (deltaMinutes === undefined || deltaMinutes === 0) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "deltaMinutes must be a non-zero integer",
        status: 400,
      };
    }

    const transition = computeAdjustTimerTransition({
      runStatus: playerRow.runStatus,
      allocatedDurationMs: playerRow.allocatedDurationMs,
      runStartedAt: playerRow.runStartedAt,
      runEndsAt: playerRow.runEndsAt,
      pausedRemainingMs: playerRow.pausedRemainingMs,
      finishedAt: playerRow.finishedAt,
      deltaMinutes,
      now,
    });

    if (!transition.ok) {
      return {
        ok: false,
        code: transition.code,
        message: transition.message,
        status: 400,
      };
    }

    await tx
      .update(players)
      .set({
        runStatus: transition.runStatus,
        allocatedDurationMs: transition.allocatedDurationMs,
        runStartedAt: transition.runStartedAt,
        runEndsAt: transition.runEndsAt,
        pausedRemainingMs: transition.pausedRemainingMs,
        finishedAt: transition.finishedAt,
      })
      .where(eq(players.id, playerId));

    await writeAuditLog(
      {
        sessionId: playerRow.sessionId,
        actorRole: auth.session.role,
        action: "PLAYER_TIMER_ADJUST",
        targetId: playerRow.id,
        details: {
          playerCode: playerRow.playerCode,
          nickname: playerRow.nickname,
          deltaMinutes,
          previousRunStatus: playerRow.runStatus,
          newRunStatus: transition.runStatus,
          newRunEndsAt: transition.runEndsAt,
          reason,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const updatedSummary = await buildAdminPlayerSummaryById(playerId, now);
  if (!updatedSummary) {
    return jsonError("PLAYER_NOT_FOUND", "Player not found", 404);
  }

  return jsonOk({
    serverNow: now,
    player: updatedSummary,
  });
}
