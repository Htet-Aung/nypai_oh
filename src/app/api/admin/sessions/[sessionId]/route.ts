import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players, sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  syncExpiredSessions,
  toPublicSessionDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const patchSessionSchema = z.object({
  action: z.enum(["open_lobby", "start", "extend", "end"]),
  deltaMinutes: z.number().int().min(-60).max(120).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const now = Date.now();
  await syncExpiredSessions(now);

  const [sessionRow] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);
  if (!sessionRow) {
    return jsonError("SESSION_NOT_FOUND", "Session not found", 404);
  }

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

  const { action, deltaMinutes } = parsed.data;
  let updates: Partial<typeof sessionRow> = { updatedAt: now };
  let auditAction = "";

  if (action === "open_lobby") {
    if (sessionRow.status !== "draft" && sessionRow.status !== "lobby") {
      return jsonError(
        "INVALID_TRANSITION",
        `Cannot open lobby from "${sessionRow.status}" state`,
        400
      );
    }
    updates = {
      status: "lobby",
      updatedAt: now,
    };
    auditAction = "SESSION_OPEN_LOBBY";
  } else if (action === "start") {
    if (sessionRow.status !== "draft" && sessionRow.status !== "lobby") {
      return jsonError(
        "INVALID_TRANSITION",
        `Cannot start timer from "${sessionRow.status}" state`,
        400
      );
    }
    const durationMs = sessionRow.durationMinutes * 60_000;
    updates = {
      status: "active",
      startedAt: now,
      endsAt: now + durationMs,
      endedAt: null,
      updatedAt: now,
    };
    auditAction = "SESSION_START";
  } else if (action === "extend") {
    if (deltaMinutes === undefined || deltaMinutes === 0) {
      return jsonError(
        "VALIDATION_ERROR",
        "deltaMinutes must be a non-zero integer",
        400
      );
    }

    const deltaMs = deltaMinutes * 60_000;

    if (sessionRow.status === "active") {
      const baseEndsAt = Math.max(now, sessionRow.endsAt ?? now);
      const newEndsAt = baseEndsAt + deltaMs;
      if (newEndsAt <= now) {
        updates = {
          status: "ended",
          endsAt: now,
          endedAt: now,
          updatedAt: now,
        };
      } else {
        updates = {
          endsAt: newEndsAt,
          updatedAt: now,
        };
      }
    } else if (sessionRow.status === "ended") {
      if (deltaMinutes <= 0) {
        return jsonError(
          "INVALID_TRANSITION",
          "Cannot subtract time from an ended session",
          400
        );
      }
      updates = {
        status: "active",
        startedAt: sessionRow.startedAt ?? now,
        endsAt: now + deltaMs,
        endedAt: null,
        updatedAt: now,
      };
    } else {
      return jsonError(
        "INVALID_TRANSITION",
        `Cannot extend time while session is "${sessionRow.status}"`,
        400
      );
    }

    auditAction = "SESSION_EXTEND";
  } else if (action === "end") {
    if (sessionRow.status !== "lobby" && sessionRow.status !== "active") {
      return jsonError(
        "INVALID_TRANSITION",
        `Session is already "${sessionRow.status}"`,
        400
      );
    }
    const clampedEndsAt =
      sessionRow.endsAt !== null && sessionRow.endsAt < now
        ? sessionRow.endsAt
        : now;

    updates = {
      status: "ended",
      endsAt: clampedEndsAt,
      endedAt: now,
      updatedAt: now,
    };
    auditAction = "SESSION_END";
  }

  await db.update(sessions).set(updates).where(eq(sessions.id, sessionId));
  const [updated] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);
  if (!updated) {
    return jsonError("INTERNAL_ERROR", "Session update failed", 500);
  }

  await writeAuditLog({
    sessionId,
    actorRole: auth.session.role,
    action: auditAction,
    targetId: sessionId,
    details: {
      previousStatus: sessionRow.status,
      newStatus: updated.status,
      deltaMinutes: deltaMinutes ?? null,
      endsAt: updated.endsAt,
    },
    createdAt: now,
  });

  return jsonOk({
    serverNow: now,
    session: toPublicSessionDTO(updated),
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const [sessionRow] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);
  if (!sessionRow) {
    return jsonError("SESSION_NOT_FOUND", "Session not found", 404);
  }

  if (sessionRow.status !== "draft") {
    return jsonError(
      "CANNOT_DELETE_SESSION",
      "Only draft sessions with 0 players can be deleted",
      400
    );
  }

  const playerRows = await db
    .select({ id: players.id })
    .from(players)
    .where(eq(players.sessionId, sessionId));

  if (playerRows.length > 0) {
    return jsonError(
      "CANNOT_DELETE_SESSION",
      "Cannot delete a session that already has participants",
      400
    );
  }

  await db.delete(sessions).where(eq(sessions.id, sessionId));

  await writeAuditLog({
    sessionId,
    actorRole: auth.session.role,
    action: "SESSION_DELETE",
    targetId: sessionId,
    details: { name: sessionRow.name, joinCode: sessionRow.joinCode },
  });

  return jsonOk({ deletedId: sessionId });
}
