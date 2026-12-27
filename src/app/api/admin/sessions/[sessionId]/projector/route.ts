import { desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { env } from "@/env";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { ProjectorStateDTO } from "@/types/api";
import {
  buildActivePartyGameForSession,
  computeSessionStats,
  pickDefaultSession,
  syncExpiredPlayerRuns,
  toPublicSessionDTO,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const now = Date.now();

  let targetSession;
  if (sessionId === "latest") {
    const all = await db.select().from(sessions).orderBy(desc(sessions.createdAt));
    targetSession = pickDefaultSession(all);
    if (!targetSession) {
      const emptyPayload: ProjectorStateDTO & { defaultPublicUrl: string } = {
        serverNow: now,
        session: null,
        telemetry: {
          totalPlayers: 0,
          notStartedCount: 0,
          runningCount: 0,
          pausedCount: 0,
          endedCount: 0,
          supersededCount: 0,
          inWaitingRoomCount: 0,
          redeemedCount: 0,
          flaggedCount: 0,
          pendingReviewCount: 0,
        },
        activePartyGame: null,
        partyEntries: [],
        defaultPublicUrl: env.NEXT_PUBLIC_APP_URL,
      };
      return jsonOk(emptyPayload);
    }
  } else {
    const [found] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);
    targetSession = found ?? null;
    if (!targetSession) {
      return jsonError("SESSION_NOT_FOUND", "Session not found", 404);
    }
  }

  await syncExpiredPlayerRuns(now, db, targetSession.id);

  const [telemetry, partyState] = await Promise.all([
    computeSessionStats(targetSession.id),
    buildActivePartyGameForSession(targetSession.id, db, { viewer: "public" }),
  ]);

  const payload: ProjectorStateDTO & { defaultPublicUrl: string } = {
    serverNow: now,
    session: toPublicSessionDTO(targetSession),
    telemetry,
    activePartyGame: partyState.activePartyGame,
    partyEntries: partyState.partyEntries,
    defaultPublicUrl: env.NEXT_PUBLIC_APP_URL,
  };

  return jsonOk(payload);
}
