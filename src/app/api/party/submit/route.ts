import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "@/db";
import { partyEntries, partyGames, partyRounds, players } from "@/db/schema";
import { safeParseJsonObject } from "@/app/api/admin/_lib/helpers";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { checkPartyTextSafety, sanitizeDisplayText } from "@/lib/party/content-safety";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { deathByAiPayloadSchema } from "@/modules/party-games/death-by-ai/schema";
import { humanOrAiPayloadSchema } from "@/modules/party-games/human-or-ai/schema";

export const dynamic = "force-dynamic";

const partySubmitRequestSchema = z.object({
  partyRoundId: z.string().min(1),
  action: z.enum(["submit", "vote"]),
  payload: z.record(z.string(), z.unknown()).default({}),
});

const votePayloadSchema = z.object({
  entryId: z.string().min(1, "Select an option to vote for"),
});

function getStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

function getVotesMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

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

  const gameSlug = roundRow.game.gameSlug;

  if (action === "submit") {
    if (roundRow.round.phase !== "submitting") {
      return jsonError(
        "SUBMISSIONS_CLOSED",
        "Submissions are only open during the submitting phase",
        409
      );
    }

    let cleanPayload: Record<string, unknown>;
    if (gameSlug === "human_or_ai") {
      const textParsed = humanOrAiPayloadSchema.safeParse(payload);
      if (!textParsed.success) {
        return jsonError(
          "INVALID_RESPONSE",
          textParsed.error.issues[0]?.message ?? "Enter your answer (2-140 chars)",
          400
        );
      }
      const safety = checkPartyTextSafety(textParsed.data.responseText);
      if (!safety.allowed) {
        return jsonError(
          "INAPPROPRIATE_CONTENT",
          safety.reason ??
            "Keep it PG and parent-friendly for the big screen! Please rewrite your answer.",
          400
        );
      }
      cleanPayload = {
        responseText: sanitizeDisplayText(textParsed.data.responseText),
      };
    } else {
      const planParsed = deathByAiPayloadSchema.safeParse(payload);
      if (!planParsed.success) {
        return jsonError(
          "INVALID_PLAN",
          planParsed.error.issues[0]?.message ?? "Enter a survival plan (2-160 chars)",
          400
        );
      }
      const safety = checkPartyTextSafety(planParsed.data.survivalPlan);
      if (!safety.allowed) {
        return jsonError(
          "INAPPROPRIATE_CONTENT",
          safety.reason ??
            "Keep it PG and parent-friendly for the big screen! Please rewrite your answer.",
          400
        );
      }
      cleanPayload = {
        survivalPlan: sanitizeDisplayText(planParsed.data.survivalPlan),
      };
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
          payloadJson: JSON.stringify(cleanPayload),
        })
        .where(eq(partyEntries.id, entryId));
    } else {
      entryId = `pe_${nanoid(10)}`;
      await db.insert(partyEntries).values({
        id: entryId,
        partyRoundId,
        playerId: player.id,
        payloadJson: JSON.stringify(cleanPayload),
        verdictJson: "{}",
        votedForEntryId: null,
        voteCount: 0,
        createdAt: now,
      });
    }

    return jsonOk({
      entryId,
      partyRoundId,
      payload: cleanPayload,
    });
  }

  // action === "vote" — open to ALL waiting-room players (spectators & parents included).
  if (roundRow.round.phase !== "voting") {
    return jsonError(
      "VOTING_CLOSED",
      "Crowd voting is only open during the voting phase",
      409
    );
  }

  const voteParsed = votePayloadSchema.safeParse(payload);
  if (!voteParsed.success) {
    return jsonError("INVALID_VOTE", "Select a valid option to vote for", 400);
  }

  const targetId = voteParsed.data.entryId;

  if (gameSlug === "human_or_ai") {
    const result = await db.transaction(async (tx) => {
      const [freshRound] = await tx
        .select()
        .from(partyRounds)
        .where(eq(partyRounds.id, partyRoundId))
        .limit(1);
      if (!freshRound || freshRound.phase !== "voting") {
        return { ok: false as const, code: "VOTING_CLOSED", message: "Voting has closed", status: 409 };
      }

      const resultsObj = safeParseJsonObject(freshRound.resultsJson);
      if (resultsObj.lineupPublishedToTv !== true) {
        return {
          ok: false as const,
          code: "VOTING_CLOSED",
          message: "Waiting for host to publish the lineup",
          status: 409,
        };
      }

      const lineup = Array.isArray(resultsObj.lineup)
        ? (resultsObj.lineup as Array<Record<string, unknown>>)
        : [];
      const targetCard = lineup.find((c) => String(c.cardId ?? "") === targetId);
      if (!targetCard) {
        return { ok: false as const, code: "CARD_NOT_FOUND", message: "Card not found", status: 400 };
      }

      if (lineup.length > 1 && targetCard.playerId === player.id) {
        return {
          ok: false as const,
          code: "SELF_VOTE_DISALLOWED",
          message: "Pick another card to accuse as the AI Impostor",
          status: 400,
        };
      }

      const votesByPlayerId = getVotesMap(resultsObj.votesByPlayerId);
      votesByPlayerId[player.id] = targetId;

      const counts = new Map<string, number>();
      for (const votedCardId of Object.values(votesByPlayerId)) {
        counts.set(votedCardId, (counts.get(votedCardId) ?? 0) + 1);
      }

      const updatedLineup = lineup.map((c) => ({
        ...c,
        voteCount: counts.get(String(c.cardId ?? "")) ?? 0,
      }));

      await tx
        .update(partyRounds)
        .set({
          resultsJson: JSON.stringify({
            ...resultsObj,
            lineup: updatedLineup,
            votesByPlayerId,
          }),
          updatedAt: Date.now(),
        })
        .where(eq(partyRounds.id, partyRoundId));

      return {
        ok: true as const,
        votedForEntryId: targetId,
        voteCount: counts.get(targetId) ?? 0,
      };
    });

    if (!result.ok) {
      return jsonError(result.code, result.message, result.status);
    }

    return jsonOk({
      partyRoundId,
      votedForEntryId: result.votedForEntryId,
      voteCount: result.voteCount,
    });
  }

  // Death by AI voting (open to spectators as well).
  const result = await db.transaction(async (tx) => {
    const [freshRound] = await tx
      .select()
      .from(partyRounds)
      .where(eq(partyRounds.id, partyRoundId))
      .limit(1);
    if (!freshRound || freshRound.phase !== "voting") {
      return { ok: false as const, code: "VOTING_CLOSED", message: "Voting has closed", status: 409 };
    }

    const resultsObj = safeParseJsonObject(freshRound.resultsJson);
    const hiddenSet = new Set(getStringArray(resultsObj.hiddenEntryIds));

    const allEntries = await tx
      .select()
      .from(partyEntries)
      .where(eq(partyEntries.partyRoundId, partyRoundId));

    for (const e of allEntries) {
      const vObj = safeParseJsonObject(e.verdictJson);
      if (vObj.hiddenByHost === true || (vObj.flaggedUnsafe === true && vObj.hiddenByHost !== false)) {
        hiddenSet.add(e.id);
      }
    }

    const visibleEntries = allEntries.filter((e) => !hiddenSet.has(e.id));
    const targetEntry = visibleEntries.find((e) => e.id === targetId);
    if (!targetEntry) {
      return { ok: false as const, code: "ENTRY_NOT_FOUND", message: "Entry not found or hidden", status: 400 };
    }

    if (visibleEntries.length > 1 && targetEntry.playerId === player.id) {
      return {
        ok: false as const,
        code: "SELF_VOTE_DISALLOWED",
        message: "Pick another explorer's survival story to vote for",
        status: 400,
      };
    }

    const votesByPlayerId = getVotesMap(resultsObj.votesByPlayerId);
    votesByPlayerId[player.id] = targetId;

    const counts = new Map<string, number>();
    for (const votedId of Object.values(votesByPlayerId)) {
      if (!hiddenSet.has(votedId)) {
        counts.set(votedId, (counts.get(votedId) ?? 0) + 1);
      }
    }

    const voterEntry = allEntries.find((e) => e.playerId === player.id);
    if (voterEntry) {
      await tx
        .update(partyEntries)
        .set({ votedForEntryId: targetId })
        .where(eq(partyEntries.id, voterEntry.id));
    }

    for (const entry of allEntries) {
      const nextCount = hiddenSet.has(entry.id) ? 0 : (counts.get(entry.id) ?? 0);
      if (nextCount !== entry.voteCount) {
        await tx
          .update(partyEntries)
          .set({ voteCount: nextCount })
          .where(eq(partyEntries.id, entry.id));
      }
    }

    await tx
      .update(partyRounds)
      .set({
        resultsJson: JSON.stringify({
          ...resultsObj,
          votesByPlayerId,
        }),
        updatedAt: Date.now(),
      })
      .where(eq(partyRounds.id, partyRoundId));

    return {
      ok: true as const,
      votedForEntryId: targetId,
      voteCount: counts.get(targetId) ?? 0,
    };
  });

  if (!result.ok) {
    return jsonError(result.code, result.message, result.status);
  }

  return jsonOk({
    partyRoundId,
    votedForEntryId: result.votedForEntryId,
    voteCount: result.voteCount,
  });
}
