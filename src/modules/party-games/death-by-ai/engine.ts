import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  partyEntries,
  partyGames,
  partyRounds,
  players,
  type PartyGameRow,
  type PartyRoundRow,
} from "@/db/schema";
import { safeParseJsonObject } from "@/app/api/admin/_lib/helpers";
import { judgeDeathByAiRound } from "@/lib/ai/party-judge";
import { pickNextDeathByAiPrompt } from "@/modules/party-games/death-by-ai/prompts";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import { partyGameConfigSchema, type PartyGameConfig } from "@/types/party-game";

export interface PartyGameServerEngine {
  slug: string;
  startGame(params: {
    sessionId: string;
    config?: Partial<PartyGameConfig>;
    customPrompt?: string | null;
    promptId?: string | null;
  }): Promise<{ gameId: string; roundId: string }>;
  advanceRound(params: {
    partyGameId: string;
  }): Promise<{
    previousPhase: string;
    nextPhase: string;
    roundId: string;
    winnerEntryId?: string | null;
    usedFallback?: boolean;
  }>;
  spotlightEntry(params: {
    partyGameId: string;
    entryId: string | null;
  }): Promise<{ roundId: string; spotlightEntryId: string | null }>;
  nextRound(params: {
    partyGameId: string;
    customPrompt?: string | null;
    promptId?: string | null;
  }): Promise<{ roundId: string; roundNumber: number }>;
  endGame(params: { partyGameId: string }): Promise<void>;
}

function parseConfig(raw: string): PartyGameConfig {
  const obj = safeParseJsonObject(raw);
  const parsed = partyGameConfigSchema.safeParse(obj);
  return parsed.success ? parsed.data : partyGameConfigSchema.parse({});
}

async function getActiveGameAndRound(partyGameId: string): Promise<{
  game: PartyGameRow;
  round: PartyRoundRow;
}> {
  const [game] = await db
    .select()
    .from(partyGames)
    .where(eq(partyGames.id, partyGameId))
    .limit(1);

  if (!game) {
    throw new Error("Party game not found");
  }
  if (game.status !== "active") {
    throw new Error("Party game has already ended");
  }

  const rounds = await db
    .select()
    .from(partyRounds)
    .where(eq(partyRounds.partyGameId, game.id))
    .orderBy(desc(partyRounds.roundNumber));

  const round =
    rounds.find((r) => r.roundNumber === game.currentRoundNumber) ?? rounds[0];
  if (!round) {
    throw new Error("Active party round not found");
  }

  return { game, round };
}

export const deathByAiEngine: PartyGameServerEngine = {
  slug: "death_by_ai",

  async startGame({ sessionId, config, customPrompt, promptId }) {
    const now = Date.now();
    const validatedConfig = partyGameConfigSchema.parse(config ?? {});
    const prompt = pickNextDeathByAiPrompt([], customPrompt, promptId);
    const gameId = `pg_${nanoid(10)}`;
    const roundId = `pr_${nanoid(10)}`;

    await db.transaction(async (tx) => {
      await tx
        .update(partyGames)
        .set({ status: "ended", endedAt: now })
        .where(and(eq(partyGames.sessionId, sessionId), eq(partyGames.status, "active")));

      await tx.insert(partyGames).values({
        id: gameId,
        sessionId,
        gameSlug: "death_by_ai",
        status: "active",
        currentRoundNumber: 1,
        configJson: JSON.stringify(validatedConfig),
        createdAt: now,
        endedAt: null,
      });

      await tx.insert(partyRounds).values({
        id: roundId,
        partyGameId: gameId,
        roundNumber: 1,
        phase: "prompting",
        promptJson: JSON.stringify(prompt),
        resultsJson: JSON.stringify({
          verdicts: [],
          spotlightEntryId: null,
          winnerEntryId: null,
        }),
        phaseEndsAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });

    return { gameId, roundId };
  },

  async advanceRound({ partyGameId }) {
    const { game, round } = await getActiveGameAndRound(partyGameId);
    const config = parseConfig(game.configJson);
    const now = Date.now();

    if (round.phase === "prompting") {
      await db
        .update(partyRounds)
        .set({
          phase: "submitting",
          phaseEndsAt: now + config.submitSeconds * 1000,
          updatedAt: now,
        })
        .where(eq(partyRounds.id, round.id));

      return {
        previousPhase: "prompting",
        nextPhase: "submitting",
        roundId: round.id,
      };
    }

    if (round.phase === "submitting" || round.phase === "judging") {
      await db
        .update(partyRounds)
        .set({
          phase: "judging",
          phaseEndsAt: null,
          updatedAt: now,
        })
        .where(eq(partyRounds.id, round.id));

      const rawEntries = await db
        .select()
        .from(partyEntries)
        .where(eq(partyEntries.partyRoundId, round.id))
        .orderBy(asc(partyEntries.createdAt));

      const playerIds = rawEntries.map((e) => e.playerId);
      const entryPlayers =
        playerIds.length > 0
          ? await db
              .select({
                id: players.id,
                playerCode: players.playerCode,
                nickname: players.nickname,
              })
              .from(players)
              .where(inArray(players.id, playerIds))
          : [];
      const playerMap = new Map(entryPlayers.map((p) => [p.id, p]));
      const prompt = parseDeathByAiPrompt(safeParseJsonObject(round.promptJson));

      const judgeInputs = rawEntries.map((entry) => {
        const p = playerMap.get(entry.playerId);
        const payload = parseDeathByAiPayload(safeParseJsonObject(entry.payloadJson));
        return {
          entryId: entry.id,
          playerCode: p?.playerCode ?? "????",
          nickname: p?.nickname ?? "Player",
          survivalPlan: payload?.survivalPlan ?? "Freeze and hope the AI forgets about me.",
        };
      });

      const judged = await judgeDeathByAiRound({
        sessionId: game.sessionId,
        prompt,
        entries: judgeInputs,
      });

      const verdictByEntryId = new Map(judged.verdicts.map((v) => [v.entryId, v]));
      const firstSpotlightId = judged.verdicts[0]?.entryId ?? null;
      const doneAt = Date.now();

      await db.transaction(async (tx) => {
        for (const entry of rawEntries) {
          const verdict = verdictByEntryId.get(entry.id);
          if (verdict) {
            await tx
              .update(partyEntries)
              .set({ verdictJson: JSON.stringify(verdict) })
              .where(eq(partyEntries.id, entry.id));
          }
        }

        await tx
          .update(partyRounds)
          .set({
            phase: "reveal",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              verdicts: judged.verdicts,
              spotlightEntryId: firstSpotlightId,
              winnerEntryId: null,
            }),
            updatedAt: doneAt,
          })
          .where(eq(partyRounds.id, round.id));
      });

      return {
        previousPhase: round.phase,
        nextPhase: "reveal",
        roundId: round.id,
        usedFallback: judged.usedFallback,
      };
    }

    if (round.phase === "reveal") {
      await db
        .update(partyRounds)
        .set({
          phase: "voting",
          phaseEndsAt: now + config.voteSeconds * 1000,
          updatedAt: now,
        })
        .where(eq(partyRounds.id, round.id));

      return {
        previousPhase: "reveal",
        nextPhase: "voting",
        roundId: round.id,
      };
    }

    if (round.phase === "voting") {
      const winnerEntryId = await db.transaction(async (tx) => {
        const rawEntries = await tx
          .select()
          .from(partyEntries)
          .where(eq(partyEntries.partyRoundId, round.id))
          .orderBy(asc(partyEntries.createdAt));

        const sorted = [...rawEntries].sort((a, b) => {
          if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
          const vA = parseDeathByAiVerdict(safeParseJsonObject(a.verdictJson));
          const vB = parseDeathByAiVerdict(safeParseJsonObject(b.verdictJson));
          const sA = vA?.survived ? 1 : 0;
          const sB = vB?.survived ? 1 : 0;
          if (sB !== sA) return sB - sA;
          return a.createdAt - b.createdAt;
        });

        const winner = sorted[0] ?? null;
        const currentResults = safeParseJsonObject(round.resultsJson);

        await tx
          .update(partyRounds)
          .set({
            phase: "results",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              ...currentResults,
              winnerEntryId: winner?.id ?? null,
              spotlightEntryId: winner?.id ?? currentResults.spotlightEntryId ?? null,
            }),
            updatedAt: now,
          })
          .where(eq(partyRounds.id, round.id));

        if (
          winner &&
          config.bonusPointsEnabled === true &&
          config.bonusPointsPerWin > 0
        ) {
          await tx
            .update(players)
            .set({
              waitingRoomBonusPoints: sql`${players.waitingRoomBonusPoints} + ${config.bonusPointsPerWin}`,
            })
            .where(eq(players.id, winner.playerId));
        }

        return winner?.id ?? null;
      });

      return {
        previousPhase: "voting",
        nextPhase: "results",
        roundId: round.id,
        winnerEntryId,
      };
    }

    return {
      previousPhase: round.phase,
      nextPhase: round.phase,
      roundId: round.id,
    };
  },

  async spotlightEntry({ partyGameId, entryId }) {
    const { round } = await getActiveGameAndRound(partyGameId);
    const currentResults = safeParseJsonObject(round.resultsJson);

    await db
      .update(partyRounds)
      .set({
        resultsJson: JSON.stringify({
          ...currentResults,
          spotlightEntryId: entryId,
        }),
        updatedAt: Date.now(),
      })
      .where(eq(partyRounds.id, round.id));

    return { roundId: round.id, spotlightEntryId: entryId };
  },

  async nextRound({ partyGameId, customPrompt, promptId }) {
    const { game } = await getActiveGameAndRound(partyGameId);
    const existingRounds = await db
      .select({ promptJson: partyRounds.promptJson })
      .from(partyRounds)
      .where(eq(partyRounds.partyGameId, game.id));

    const usedPromptIds = existingRounds
      .map((r) => {
        const obj = safeParseJsonObject(r.promptJson);
        return typeof obj.id === "string" ? obj.id : "";
      })
      .filter(Boolean);

    const nextNumber = game.currentRoundNumber + 1;
    const prompt = pickNextDeathByAiPrompt(usedPromptIds, customPrompt, promptId);
    const roundId = `pr_${nanoid(10)}`;
    const now = Date.now();

    await db.transaction(async (tx) => {
      await tx
        .update(partyGames)
        .set({ currentRoundNumber: nextNumber })
        .where(eq(partyGames.id, game.id));

      await tx.insert(partyRounds).values({
        id: roundId,
        partyGameId: game.id,
        roundNumber: nextNumber,
        phase: "prompting",
        promptJson: JSON.stringify(prompt),
        resultsJson: JSON.stringify({
          verdicts: [],
          spotlightEntryId: null,
          winnerEntryId: null,
        }),
        phaseEndsAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });

    return { roundId, roundNumber: nextNumber };
  },

  async endGame({ partyGameId }) {
    await db
      .update(partyGames)
      .set({
        status: "ended",
        endedAt: Date.now(),
      })
      .where(eq(partyGames.id, partyGameId));
  },
};
