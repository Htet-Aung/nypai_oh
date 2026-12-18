import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "@/db";
import { partyEntries, partyGames, partyRounds, players } from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { deathByAiPayloadSchema } from "@/modules/party-games/death-by-ai/schema";

export const dynamic = "force-dynamic";

const partySubmitRequestSchema = z.object({
  partyRoundId: z.string().min(1),
  action: z.enum(["submit", "vote"]),
  payload: z.record(z.string(), z.unknown()).default({}),
});

const votePayloadSchema = z.object({
  entryId: z.string().min(1, "Select an entry to vote for"),
});

export async function POST(request: NextRequest) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON", 400);
  }

  const parsed = partySubmitRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid party action payload",
      400
    );
  }

  const { partyRoundId, action, payload } = parsed.data;
  const { player, session } = auth;
  const now = Date.now();

  const [roundRow] = await db
    .select({
      round: partyRounds,
      game: partyGames,
    })
    .from(partyRounds)
    .innerJoin(partyGames, eq(partyRounds.partyGameId, partyGames.id))
    .where(eq(partyRounds.id, partyRoundId))
    .limit(1);

  if (!roundRow || roundRow.game.sessionId !== session.id) {
    return jsonError("ROUND_NOT_FOUND", "Party round not found for your session", 404);
  }

  if (roundRow.game.status !== "active") {
    return jsonError("GAME_ENDED", "This party game has already ended", 409);
  }

  await db
    .update(players)
    .set({ inWaitingRoom: true, lastSeenAt: now })
    .where(eq(players.id, player.id));

  if (action === "submit") {
    if (roundRow.round.phase !== "submitting") {
      return jsonError(
        "SUBMISSIONS_CLOSED",
        "Submissions are only open during the submitting phase",
        409
      );
    }

    const planParsed = deathByAiPayloadSchema.safeParse(payload);
    if (!planParsed.success) {
      return jsonError(
        "INVALID_PLAN",
        planParsed.error.issues[0]?.message ?? "Enter a survival plan (2-160 chars)",
        400
      );
    }

    const existing = await db
      .select()
      .from(partyEntries)
      .where(
        and(
          eq(partyEntries.partyRoundId, partyRoundId),
          eq(partyEntries.playerId, player.id)
        )
      )
      .limit(1);

    let entryId: string;
    if (existing[0]) {
      entryId = existing[0].id;
      await db
        .update(partyEntries)
        .set({
          payloadJson: JSON.stringify(planParsed.data),
        })
        .where(eq(partyEntries.id, entryId));
    } else {
      entryId = `pe_${nanoid(10)}`;
      await db.insert(partyEntries).values({
        id: entryId,
        partyRoundId,
        playerId: player.id,
        payloadJson: JSON.stringify(planParsed.data),
        verdictJson: "{}",
        votedForEntryId: null,
        voteCount: 0,
        createdAt: now,
      });
    }

    return jsonOk({
      entryId,
      partyRoundId,
      payload: planParsed.data,
    });
  }

  // action === "vote"
  if (roundRow.round.phase !== "voting") {
    return jsonError(
      "VOTING_CLOSED",
      "Crowd voting is only open during the voting phase",
      409
    );
  }

  const voteParsed = votePayloadSchema.safeParse(payload);
  if (!voteParsed.success) {
    return jsonError("INVALID_VOTE", "Select a valid entry to vote for", 400);
  }

  const targetEntryId = voteParsed.data.entryId;

  const result = await db.transaction(async (tx) => {
    const allEntries = await tx
      .select()
      .from(partyEntries)
      .where(eq(partyEntries.partyRoundId, partyRoundId));

    const targetEntry = allEntries.find((e) => e.id === targetEntryId);
    if (!targetEntry) {
      return { ok: false as const, code: "ENTRY_NOT_FOUND", message: "Entry not found" };
    }

    const voterEntry = allEntries.find((e) => e.playerId === player.id);
    if (!voterEntry) {
      return {
        ok: false as const,
        code: "NO_ENTRY_TO_VOTE",
        message: "Submit a survival plan in this round to cast a vote",
      };
    }

    if (allEntries.length > 1 && targetEntry.playerId === player.id) {
      return {
        ok: false as const,
        code: "SELF_VOTE_DISALLOWED",
        message: "Pick another explorer's survival story to vote for",
      };
    }

    await tx
      .update(partyEntries)
      .set({ votedForEntryId: targetEntryId })
      .where(eq(partyEntries.id, voterEntry.id));

    const counts = new Map<string, number>();
    for (const entry of allEntries) {
      const votedFor =
        entry.id === voterEntry.id ? targetEntryId : entry.votedForEntryId;
      if (votedFor) {
        counts.set(votedFor, (counts.get(votedFor) ?? 0) + 1);
      }
    }

    for (const entry of allEntries) {
      const nextCount = counts.get(entry.id) ?? 0;
      if (nextCount !== entry.voteCount) {
        await tx
          .update(partyEntries)
          .set({ voteCount: nextCount })
          .where(eq(partyEntries.id, entry.id));
      }
    }

    return {
      ok: true as const,
      votedForEntryId: targetEntryId,
      voteCount: counts.get(targetEntryId) ?? 0,
    };
  });

  if (!result.ok) {
    return jsonError(result.code, result.message, 400);
  }

  return jsonOk({
    partyRoundId,
    votedForEntryId: result.votedForEntryId,
    voteCount: result.voteCount,
  });
}
