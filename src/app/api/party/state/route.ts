import { NextRequest } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import {
  buildActivePartyGameForSession,
  toPublicPlayerDTO,
  toPublicSessionDTO,
} from "@/app/api/admin/_lib/helpers";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { jsonOk } from "@/lib/utils/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  const { player, session } = auth;

  await db
    .update(players)
    .set({
      inWaitingRoom: true,
      lastSeenAt: now,
    })
    .where(eq(players.id, player.id));

  const updatedPlayer = {
    ...player,
    inWaitingRoom: true,
    lastSeenAt: now,
  };

  const [waitingRows, partyBundle] = await Promise.all([
    db
      .select({ id: players.id })
      .from(players)
      .where(
        and(
          eq(players.sessionId, session.id),
          eq(players.inWaitingRoom, true),
          ne(players.runStatus, "superseded")
        )
      ),
    buildActivePartyGameForSession(session.id),
  ]);

  const myEntry =
    partyBundle.partyEntries.find((entry) => entry.playerId === player.id) ?? null;

  return jsonOk({
    serverNow: now,
    session: toPublicSessionDTO(session),
    player: toPublicPlayerDTO(updatedPlayer),
    waitingCount: waitingRows.length,
    activeGame: partyBundle.activePartyGame,
    entries: partyBundle.partyEntries,
    myEntry,
  });
}
