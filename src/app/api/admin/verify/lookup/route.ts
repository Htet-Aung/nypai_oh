import { and, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players, sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  buildVerifyLookupForPlayer,
  pickDefaultSession,
  syncExpiredPlayerRuns,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin", "booth"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  const playerCode = (request.nextUrl.searchParams.get("playerCode") ?? "").trim();
  const requestedSessionId = (request.nextUrl.searchParams.get("sessionId") ?? "").trim();

  if (!/^\d{4}$/.test(playerCode)) {
    return jsonError(
      "INVALID_PLAYER_CODE",
      "Please enter a valid 4-digit Player ID (1000-9999)",
      400
    );
  }

  let sessionId = requestedSessionId;
  if (!sessionId) {
    const allSessions = await db
      .select()
      .from(sessions)
      .orderBy(desc(sessions.createdAt));
    const defaultSession = pickDefaultSession(allSessions);
    if (!defaultSession) {
      return jsonError("SESSION_NOT_FOUND", "No sessions exist yet", 404);
    }
    sessionId = defaultSession.id;
  } else {
    const [target] = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);
    if (!target) {
      return jsonError("SESSION_NOT_FOUND", "Selected session was not found", 404);
    }
  }

  await syncExpiredPlayerRuns(now, db, sessionId);

  const [playerRow] = await db
    .select({ id: players.id })
    .from(players)
    .where(and(eq(players.sessionId, sessionId), eq(players.playerCode, playerCode)))
    .limit(1);

  if (!playerRow) {
    return jsonError(
      "PLAYER_NOT_FOUND",
      `No participant with Player ID #${playerCode} found in this session`,
      404
    );
  }

  const result = await buildVerifyLookupForPlayer(playerRow.id, now);
  if (!result) {
    return jsonError("PLAYER_NOT_FOUND", "Player lookup failed", 404);
  }

  return jsonOk(result);
}
