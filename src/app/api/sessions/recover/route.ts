import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players, sessions, type PlayerRow, type SessionRow } from "@/db/schema";
import { setPlayerAuthCookie } from "@/lib/auth/player-auth";
import { toPublicPlayerDTO, toPublicSessionDTO } from "@/lib/game/player-state";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { RecoverSessionResponseDTO } from "@/types/api";

export const dynamic = "force-dynamic";

const recoverByTokenSchema = z.object({
  recoverToken: z
    .string()
    .trim()
    .min(4, "Recovery token is required")
    .max(128, "Recovery token is invalid"),
});

const recoverByFieldsSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .min(1, "Session code is required")
    .max(16, "Session code is too long"),
  playerCode: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Player ID must be a 4-digit number"),
  nickname: z
    .string()
    .trim()
    .min(1, "Nickname is required")
    .max(24, "Nickname is too long"),
});

const recoverBodySchema = z.union([recoverByTokenSchema, recoverByFieldsSchema]);

type RecoverOutcome =
  | { ok: true; player: PlayerRow; session: SessionRow }
  | { ok: false; code: string; message: string; status: number };

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON request body", 400);
  }

  const parsed = recoverBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid recovery request",
      400
    );
  }

  const now = Date.now();
  let outcome: RecoverOutcome;

  if ("recoverToken" in parsed.data) {
    const token = parsed.data.recoverToken;

    outcome = await db.transaction(async (tx): Promise<RecoverOutcome> => {
      const playerRows = await tx
        .select()
        .from(players)
        .where(eq(players.reconnectToken, token))
        .limit(1);

      const player = playerRows[0];
      if (!player) {
        return {
          ok: false,
          code: "INVALID_RECOVER_TOKEN",
          message: "This recovery link is invalid or has already been used.",
          status: 404,
        };
      }

      if (player.runStatus === "superseded") {
        return {
          ok: false,
          code: "PLAYER_SUPERSEDED",
          message:
            "This session has been replaced by a replacement rescue run. Please scan your new rescue QR code or ask an admin.",
          status: 403,
        };
      }

      const sessionRows = await tx
        .select()
        .from(sessions)
        .where(eq(sessions.id, player.sessionId))
        .limit(1);

      const session = sessionRows[0];
      if (!session) {
        return {
          ok: false,
          code: "SESSION_NOT_FOUND",
          message: "Session for this player could not be found.",
          status: 404,
        };
      }

      const updatedRows = await tx
        .update(players)
        .set({
          reconnectToken: null,
          lastSeenAt: now,
        })
        .where(and(eq(players.id, player.id), eq(players.reconnectToken, token)))
        .returning();

      const updatedPlayer = updatedRows[0];
      if (!updatedPlayer) {
        return {
          ok: false,
          code: "INVALID_RECOVER_TOKEN",
          message: "This recovery link has already been used.",
          status: 404,
        };
      }

      return { ok: true, player: updatedPlayer, session };
    });
  } else {
    const normalizedJoinCode = parsed.data.joinCode.toUpperCase();
    const normalizedNickname = parsed.data.nickname.trim().toLowerCase();
    const { playerCode } = parsed.data;

    const sessionRows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.joinCode, normalizedJoinCode))
      .limit(1);

    const session = sessionRows[0];
    if (!session) {
      return jsonError(
        "SESSION_NOT_FOUND",
        "Room code not found. Please check the room code on the big screen or volunteer card.",
        404
      );
    }

    const playerRows = await db
      .select()
      .from(players)
      .where(and(eq(players.sessionId, session.id), eq(players.playerCode, playerCode)))
      .limit(1);

    const player = playerRows[0];
    if (!player || player.nickname.trim().toLowerCase() !== normalizedNickname) {
      return jsonError(
        "PLAYER_NOT_FOUND",
        "No matching player found for that Room Code, 4-digit Player ID, and Nickname.",
        404
      );
    }

    if (player.runStatus === "superseded") {
      return jsonError(
        "PLAYER_SUPERSEDED",
        "This run was replaced with a new rescue run. Please use your new 4-digit Player ID or ask staff for your new QR code.",
        403
      );
    }

    const updatedRows = await db
      .update(players)
      .set({ lastSeenAt: now })
      .where(eq(players.id, player.id))
      .returning();

    outcome = {
      ok: true,
      player: updatedRows[0] ?? player,
      session,
    };
  }

  if (!outcome.ok) {
    return jsonError(outcome.code, outcome.message, outcome.status);
  }

  const response = jsonOk<RecoverSessionResponseDTO>({
    authToken: outcome.player.authToken,
    player: toPublicPlayerDTO(outcome.player),
    session: toPublicSessionDTO(outcome.session),
  });

  setPlayerAuthCookie(response, outcome.player.authToken, request);
  return response;
}
