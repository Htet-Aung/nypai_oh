import { NextRequest } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { partyEntries, players } from "@/db/schema";
import {
  buildActivePartyGameForSession,
  safeParseJsonObject,
  toPublicPlayerDTO,
  toPublicSessionDTO,
} from "@/app/api/admin/_lib/helpers";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { jsonOk } from "@/lib/utils/http";
import type { PartyEntryDTO } from "@/types/party-game";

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
    buildActivePartyGameForSession(session.id, db, {
      viewer: "public",
      viewerPlayerId: player.id,
    }),
  ]);

  let myEntry: PartyEntryDTO | null =
    partyBundle.partyEntries.find((entry) => entry.playerId === player.id) ?? null;

  // If the player's own entry was filtered out (auto-flagged/hidden), return only to them
  // so their phone shows a polite PG reminder without exposing it to anyone else.
  if (!myEntry && partyBundle.activePartyGame?.currentRound?.id) {
    const [ownRow] = await db
      .select()
      .from(partyEntries)
      .where(
        and(
          eq(partyEntries.partyRoundId, partyBundle.activePartyGame.currentRound.id),
          eq(partyEntries.playerId, player.id)
        )
      )
      .limit(1);

    if (ownRow) {
      const verdictObj = safeParseJsonObject(ownRow.verdictJson);
      myEntry = {
        id: ownRow.id,
        partyRoundId: ownRow.partyRoundId,
        playerId: ownRow.playerId,
        playerCode: player.playerCode,
        nickname: player.nickname,
        payload: safeParseJsonObject(ownRow.payloadJson),
        verdict: null,
        votedForEntryId: ownRow.votedForEntryId,
        voteCount: 0,
        createdAt: ownRow.createdAt,
        moderation: {
          flaggedUnsafe: verdictObj.flaggedUnsafe === true,
          safetyReason:
            typeof verdictObj.safetyReason === "string"
              ? verdictObj.safetyReason
              : undefined,
          hiddenByHost: true,
        },
      };
    }
  }

  return jsonOk({
    serverNow: now,
    session: toPublicSessionDTO(session),
    player: toPublicPlayerDTO(updatedPlayer),
    waitingCount: waitingRows.length,
    activeGame: partyBundle.activePartyGame,
    entries: partyBundle.partyEntries,
    myEntry,
    myVotedTargetId: partyBundle.myVotedTargetId,
  });
}
