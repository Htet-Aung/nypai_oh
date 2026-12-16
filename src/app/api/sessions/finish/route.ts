import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import {
  buildPlayerProgressSnapshot,
  toPublicPlayerDTO,
} from "@/lib/game/player-state";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { FinishRunResponseDTO } from "@/types/api";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { player, session } = auth;
  const now = Date.now();
  const extraPausedMs =
    player.runStatus === "paused" && player.pausedAt !== null
      ? Math.max(0, now - player.pausedAt)
      : 0;

  const updatedPlayer = await db.transaction(async (tx) => {
    const updated = await tx
      .update(players)
      .set({
        runStatus: "ended",
        finishedAt: player.finishedAt ?? now,
        inWaitingRoom: true,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: Math.max(0, player.totalPausedMs) + extraPausedMs,
        lastSeenAt: now,
      })
      .where(eq(players.id, player.id))
      .returning();

    return updated[0] ?? null;
  });

  if (!updatedPlayer) {
    return jsonError("PLAYER_NOT_FOUND", "Player record not found", 404);
  }

  const snapshot = await buildPlayerProgressSnapshot({
    session,
    player: updatedPlayer,
    serverNow: now,
  });

  return jsonOk<FinishRunResponseDTO>({
    serverNow: now,
    player: toPublicPlayerDTO(updatedPlayer),
    progress: snapshot.progress,
  });
}
