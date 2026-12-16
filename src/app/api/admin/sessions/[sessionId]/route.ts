import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players, sessions, type SessionRow } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { computeHardPlayCutoffAt } from "@/lib/game/timer-engine";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { parseScoringConfig, scoringConfigSchema } from "@/types/question";
import {
  computeSessionStats,
  syncExpiredPlayerRuns,
  toPublicSessionDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const patchSessionSchema = z.object({
  action: z.enum(["activate", "end", "reopen", "update_settings", "extend_cutoff"]),
  deltaMinutes: z.coerce.number().int().min(-180).max(240).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  returnRoomLocation: z.string().trim().min(2).max(200).optional(),
  playerDurationMinutes: z.coerce.number().int().min(5).max(180).optional(),
  walkBackBufferMinutes: z.coerce.number().int().min(0).max(120).optional(),
  returnByAt: z.number().int().positive().nullable().optional(),
  scoringConfig: scoringConfigSchema.optional(),
});

export async function PATCH(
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

  const parsed = patchSessionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid session action",
      400
    );
  }

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; updated: SessionRow }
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

    const data = parsed.data;
    let updates: Partial<SessionRow> = { updatedAt: now };
    let auditAction = "";
    let auditDetails: Record<string, unknown> = {
      previousStatus: sessionRow.status,
    };

    if (data.action === "activate") {
      if (sessionRow.status === "active") {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          message: "Session is already active",
          status: 400,
        };
      }
      if (sessionRow.status === "ended") {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          message: "Ended sessions should be reopened via 'reopen'",
          status: 400,
        };
      }
      updates = {
        status: "active",
        endedAt: null,
        updatedAt: now,
      };
      auditAction = "SESSION_ACTIVATE";
      auditDetails = {
        ...auditDetails,
        newStatus: "active",
      };
    } else if (data.action === "end") {
      if (sessionRow.status === "ended") {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          message: "Session is already ended",
          status: 400,
        };
      }
      updates = {
        status: "ended",
        endedAt: now,
        updatedAt: now,
      };
      auditAction = "SESSION_END";
      auditDetails = {
        ...auditDetails,
        newStatus: "ended",
        endedAt: now,
      };
    } else if (data.action === "reopen") {
      if (sessionRow.status !== "ended") {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          message: `Cannot reopen a session that is "${sessionRow.status}"`,
          status: 400,
        };
      }

      let nextReturnByAt = sessionRow.returnByAt;
      let nextHardPlayCutoffAt = sessionRow.hardPlayCutoffAt;
      if (data.deltaMinutes && data.deltaMinutes > 0 && nextReturnByAt !== null) {
        nextReturnByAt += data.deltaMinutes * 60_000;
        nextHardPlayCutoffAt = computeHardPlayCutoffAt(
          nextReturnByAt,
          sessionRow.walkBackBufferMinutes
        );
      }

      updates = {
        status: "active",
        endedAt: null,
        returnByAt: nextReturnByAt,
        hardPlayCutoffAt: nextHardPlayCutoffAt,
        updatedAt: now,
      };
      auditAction = "SESSION_REOPEN";
      auditDetails = {
        ...auditDetails,
        newStatus: "active",
        deltaMinutes: data.deltaMinutes ?? null,
        returnByAt: nextReturnByAt,
        hardPlayCutoffAt: nextHardPlayCutoffAt,
      };
    } else if (data.action === "update_settings") {
      const nextName = data.name ?? sessionRow.name;
      const nextReturnRoomLocation =
        data.returnRoomLocation ?? sessionRow.returnRoomLocation;
      const nextDuration =
        data.playerDurationMinutes ?? sessionRow.playerDurationMinutes;
      const nextBuffer =
        data.walkBackBufferMinutes ?? sessionRow.walkBackBufferMinutes;
      const nextReturnByAt =
        data.returnByAt !== undefined ? data.returnByAt : sessionRow.returnByAt;
      const nextHardCutoff = computeHardPlayCutoffAt(nextReturnByAt, nextBuffer);
      const nextScoringConfig = data.scoringConfig
        ? data.scoringConfig
        : parseScoringConfig(sessionRow.scoringConfigJson);

      updates = {
        name: nextName,
        returnRoomLocation: nextReturnRoomLocation,
        playerDurationMinutes: nextDuration,
        walkBackBufferMinutes: nextBuffer,
        returnByAt: nextReturnByAt,
        hardPlayCutoffAt: nextHardCutoff,
        scoringConfigJson: JSON.stringify(nextScoringConfig),
        updatedAt: now,
      };
      auditAction = "SESSION_UPDATE_SETTINGS";
      auditDetails = {
        name: nextName,
        returnRoomLocation: nextReturnRoomLocation,
        playerDurationMinutes: nextDuration,
        walkBackBufferMinutes: nextBuffer,
        returnByAt: nextReturnByAt,
        hardPlayCutoffAt: nextHardCutoff,
        scoringConfigUpdated: Boolean(data.scoringConfig),
      };
    } else if (data.action === "extend_cutoff") {
      if (data.deltaMinutes === undefined || data.deltaMinutes === 0) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          message: "deltaMinutes must be a non-zero integer",
          status: 400,
        };
      }
      if (sessionRow.returnByAt === null) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          message:
            "Session has no Return-By deadline set. Configure Return-By time in Room Settings first.",
          status: 400,
        };
      }

      const deltaMs = data.deltaMinutes * 60_000;
      const nextReturnByAt = sessionRow.returnByAt + deltaMs;
      const nextHardPlayCutoffAt = computeHardPlayCutoffAt(
        nextReturnByAt,
        sessionRow.walkBackBufferMinutes
      );

      updates = {
        returnByAt: nextReturnByAt,
        hardPlayCutoffAt: nextHardPlayCutoffAt,
        updatedAt: now,
      };
      auditAction = "SESSION_EXTEND_CUTOFF";
      auditDetails = {
        deltaMinutes: data.deltaMinutes,
        previousReturnByAt: sessionRow.returnByAt,
        nextReturnByAt,
        previousHardPlayCutoffAt: sessionRow.hardPlayCutoffAt,
        nextHardPlayCutoffAt,
      };
    }

    await tx.update(sessions).set(updates).where(eq(sessions.id, sessionId));

    const [updated] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);

    if (!updated) {
      return {
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Session update failed",
        status: 500,
      };
    }

    await writeAuditLog(
      {
        sessionId,
        actorRole: auth.session.role,
        action: auditAction,
        targetId: sessionId,
        details: auditDetails,
        createdAt: now,
      },
      tx
    );

    return { ok: true, updated };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const telemetry = await computeSessionStats(sessionId);

  return jsonOk({
    serverNow: now,
    session: {
      ...toPublicSessionDTO(txResult.updated),
      createdAt: txResult.updated.createdAt,
      updatedAt: txResult.updated.updatedAt,
      telemetry,
    },
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const now = Date.now();

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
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

    if (sessionRow.status !== "draft") {
      return {
        ok: false,
        code: "CANNOT_DELETE_SESSION",
        message: "Only draft sessions with 0 players can be deleted",
        status: 400,
      };
    }

    const playerRows = await tx
      .select({ id: players.id })
      .from(players)
      .where(eq(players.sessionId, sessionId));

    if (playerRows.length > 0) {
      return {
        ok: false,
        code: "CANNOT_DELETE_SESSION",
        message: "Cannot delete a session that already has participants",
        status: 400,
      };
    }

    await tx.delete(sessions).where(eq(sessions.id, sessionId));

    await writeAuditLog(
      {
        sessionId,
        actorRole: auth.session.role,
        action: "SESSION_DELETE",
        targetId: sessionId,
        details: { name: sessionRow.name, joinCode: sessionRow.joinCode },
        createdAt: now,
      },
      tx
    );

    return { ok: true };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  return jsonOk({ deletedId: sessionId });
}
