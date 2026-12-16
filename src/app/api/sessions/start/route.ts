import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { buildQuestStateDTO } from "@/lib/game/player-state";
import { computeStartRunTimestamps } from "@/lib/game/timer-engine";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { QuestStateDTO, StartRunResponseDTO } from "@/types/api";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { player, session } = auth;

  if (session.status !== "active") {
    return jsonError(
      "SESSION_NOT_ACTIVE",
      session.status === "ended"
        ? "This session has already ended."
        : "This session is not currently active.",
      403
    );
  }

  if (player.runStatus !== "not_started") {
    return jsonError(
      "ALREADY_STARTED",
      "Your quest timer has already been started.",
      409
    );
  }

  const now = Date.now();
  const timestamps = computeStartRunTimestamps({
    playerDurationMinutes: session.playerDurationMinutes,
    hardPlayCutoffAt: session.hardPlayCutoffAt,
    now,
  });

  if (!timestamps.ok) {
    return jsonError(timestamps.code, timestamps.message, 403);
  }

  const updatedPlayer = await db.transaction(async (tx) => {
    const updated = await tx
      .update(players)
      .set({
        runStatus: "running",
        allocatedDurationMs: timestamps.allocatedDurationMs,
        runStartedAt: timestamps.runStartedAt,
        runEndsAt: timestamps.runEndsAt,
        lastSeenAt: now,
      })
      .where(and(eq(players.id, player.id), eq(players.runStatus, "not_started")))
      .returning();

    return updated[0] ?? null;
  });

  if (!updatedPlayer) {
    return jsonError(
      "ALREADY_STARTED",
      "Your quest timer has already been started.",
      409
    );
  }

  const questState = await buildQuestStateDTO({
    session,
    player: updatedPlayer,
    serverNow: now,
  });

  return jsonOk<StartRunResponseDTO & QuestStateDTO>(questState);
}
