import { and, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players, sessions, submissions } from "@/db/schema";
import { env } from "@/env";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { ProjectorStateDTO } from "@/types/api";
import {
  pickDefaultSession,
  syncExpiredSessions,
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
  await syncExpiredSessions(now);

  let targetSession;
  if (sessionId === "latest") {
    const all = await db.select().from(sessions).orderBy(desc(sessions.createdAt));
    targetSession = pickDefaultSession(all);
    if (!targetSession) {
      const payload: ProjectorStateDTO & { defaultPublicUrl: string } = {
        serverNow: now,
        session: null,
        joinedCount: 0,
        totalSolvedSubmissions: 0,
        defaultPublicUrl: env.NEXT_PUBLIC_APP_URL,
      };
      return jsonOk(payload);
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

  const [joinedRows, correctBeforeCutoffSubs] = await Promise.all([
    db
      .select({ id: players.id })
      .from(players)
      .where(eq(players.sessionId, targetSession.id)),
    db
      .select({
        playerId: submissions.playerId,
        clueId: submissions.clueId,
      })
      .from(submissions)
      .where(
        and(
          eq(submissions.sessionId, targetSession.id),
          eq(submissions.isCorrect, true),
          eq(submissions.beforeCutoff, true)
        )
      ),
  ]);

  const distinctSolved = new Set(
    correctBeforeCutoffSubs.map((s) => `${s.playerId}::${s.clueId}`)
  );

  const payload: ProjectorStateDTO & { defaultPublicUrl: string } = {
    serverNow: now,
    session: toPublicSessionDTO(targetSession),
    joinedCount: joinedRows.length,
    totalSolvedSubmissions: distinctSolved.size,
    defaultPublicUrl: env.NEXT_PUBLIC_APP_URL,
  };

  return jsonOk(payload);
}
