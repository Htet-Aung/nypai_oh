import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { ReconnectTokenResponseDTO } from "@/types/api";
import { writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ playerId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { playerId } = await context.params;
  const now = Date.now();

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | {
        ok: true;
        playerId: string;
        playerCode: string;
        nickname: string;
        reconnectToken: string;
      }
  > => {
    const [playerRow] = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (!playerRow) {
      return {
        ok: false,
        code: "PLAYER_NOT_FOUND",
        message: "Player not found",
        status: 404,
      };
    }

    if (playerRow.runStatus === "superseded") {
      return {
        ok: false,
        code: "PLAYER_SUPERSEDED",
        message:
          "Cannot generate a reconnect QR for a superseded player. Generate a QR for their rescued player ID instead.",
        status: 409,
      };
    }

    const reconnectToken = nanoid(24);

    await tx
      .update(players)
      .set({ reconnectToken })
      .where(eq(players.id, playerId));

    await writeAuditLog(
      {
        sessionId: playerRow.sessionId,
        actorRole: auth.session.role,
        action: "PLAYER_RECONNECT_QR",
        targetId: playerRow.id,
        details: {
          playerCode: playerRow.playerCode,
          nickname: playerRow.nickname,
        },
        createdAt: now,
      },
      tx
    );

    return {
      ok: true,
      playerId: playerRow.id,
      playerCode: playerRow.playerCode,
      nickname: playerRow.nickname,
      reconnectToken,
    };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const recoverUrl = `/?recover=${encodeURIComponent(txResult.reconnectToken)}`;

  const payload: ReconnectTokenResponseDTO & { recoverToken: string } = {
    playerId: txResult.playerId,
    playerCode: txResult.playerCode,
    nickname: txResult.nickname,
    reconnectToken: txResult.reconnectToken,
    recoverToken: txResult.reconnectToken,
    recoverUrl,
  };

  return jsonOk(payload);
}
