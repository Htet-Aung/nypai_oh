import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  buildVerifyLookupForPlayer,
  syncExpiredPlayerRuns,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const redeemSchema = z.object({
  playerId: z.string().min(1, "playerId is required"),
  action: z.enum(["claim", "undo"]),
  note: z.string().trim().max(100).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin", "booth"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid redemption payload",
      400
    );
  }

  const { playerId, action, note } = parsed.data;

  if (action === "undo" && auth.session.role !== "admin") {
    return jsonError(
      "FORBIDDEN",
      "Only full Admins can undo a prize claim",
      403
    );
  }

  const now = Date.now();
  await syncExpiredPlayerRuns(now);

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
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
        message: "Participant record not found",
        status: 404,
      };
    }

    if (action === "claim") {
      if (playerRow.runStatus === "superseded") {
        return {
          ok: false,
          code: "PLAYER_SUPERSEDED",
          message:
            "This player record was superseded by an Admin Rescue Run and cannot claim prizes. Look up the new rescued 4-digit Player ID instead.",
          status: 403,
        };
      }

      if (playerRow.redeemedAt !== null) {
        const claimedAtText = new Date(playerRow.redeemedAt).toLocaleTimeString();
        return {
          ok: false,
          code: "ALREADY_CLAIMED",
          message: `Prize already claimed at ${claimedAtText}${playerRow.redeemedTierName ? ` (${playerRow.redeemedTierName})` : ""}`,
          status: 409,
        };
      }

      const lookup = await buildVerifyLookupForPlayer(playerId, now, tx);
      if (!lookup || !lookup.tierEvaluation.currentTier) {
        return {
          ok: false,
          code: "NOT_ELIGIBLE",
          message: "Participant has not unlocked an eligible reward tier yet",
          status: 400,
        };
      }

      const tierName = lookup.tierEvaluation.currentTier.tierName;
      const cleanNote = note ? note : null;

      await tx
        .update(players)
        .set({
          redeemedAt: now,
          redeemedTierName: tierName,
          redeemedByNote: cleanNote,
        })
        .where(eq(players.id, playerId));

      await writeAuditLog(
        {
          sessionId: playerRow.sessionId,
          actorRole: auth.session.role,
          action: "PRIZE_REDEEM",
          targetId: playerRow.id,
          details: {
            playerCode: playerRow.playerCode,
            nickname: playerRow.nickname,
            totalPoints: lookup.scoreBreakdown.totalPoints,
            solvedBeforeCutoffCount: lookup.scoreBreakdown.solvedBeforeCutoffCount,
            tierName,
            note: cleanNote,
          },
          createdAt: now,
        },
        tx
      );

      return { ok: true };
    }

    // action === "undo" (already checked admin role above)
    if (playerRow.redeemedAt === null) {
      return {
        ok: false,
        code: "NOT_CLAIMED",
        message: "This participant has not claimed a prize yet",
        status: 409,
      };
    }

    const prevRedeemedAt = playerRow.redeemedAt;
    const prevTierName = playerRow.redeemedTierName;
    const prevNote = playerRow.redeemedByNote;

    await tx
      .update(players)
      .set({
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
      })
      .where(eq(players.id, playerId));

    await writeAuditLog(
      {
        sessionId: playerRow.sessionId,
        actorRole: auth.session.role,
        action: "PRIZE_REDEEM_UNDO",
        targetId: playerRow.id,
        details: {
          playerCode: playerRow.playerCode,
          nickname: playerRow.nickname,
          previousRedeemedAt: prevRedeemedAt,
          previousTierName: prevTierName,
          previousNote: prevNote,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const updated = await buildVerifyLookupForPlayer(playerId, now);
  if (!updated) {
    return jsonError("PLAYER_NOT_FOUND", "Participant record not found", 404);
  }

  return jsonOk(updated);
}
