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
import {
  generateDeathByAiScenario,
  judgeDeathByAiRound,
} from "@/lib/ai/party-judge";
import { pickNextDeathByAiPrompt } from "@/modules/party-games/death-by-ai/prompts";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import type { PartyGameServerEngine } from "@/modules/party-games/server-engines";
import {
  partyGameConfigSchema,
  type PartyGameConfig,
  type PartyLeaderboardEntryDTO,
} from "@/types/party-game";

function parseConfig(raw: string): PartyGameConfig {
  const obj = safeParseJsonObject(raw);
  const parsed = partyGameConfigSchema.safeParse(obj);
  return parsed.success ? parsed.data : partyGameConfigSchema.parse({});
}

function getHiddenIds(resultsObj: Record<string, unknown>): string[] {
  return Array.isArray(resultsObj.hiddenEntryIds)
    ? resultsObj.hiddenEntryIds.filter((x): x is string => typeof x === "string")
    : [];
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

async function computeDeathByAiLeaderboard(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partyGameId: string,
  latestRoundId: string,
  latestWinnerEntryId: string | null,
  latestHiddenSet: Set<string>
): Promise<PartyLeaderboardEntryDTO[]> {
  const allRounds = await tx
    .select()
    .from(partyRounds)
    .where(eq(partyRounds.partyGameId, partyGameId))
    .orderBy(asc(partyRounds.roundNumber));

  const roundIds = allRounds.map((r) => r.id);
  const allEntries =
    roundIds.length > 0
      ? await tx
          .select()
          .from(partyEntries)
          .where(inArray(partyEntries.partyRoundId, roundIds))
          .orderBy(asc(partyEntries.createdAt))
      : [];

  const entriesByRound = new Map<string, typeof allEntries>();
  const playerIdsSet = new Set<string>();
  for (const e of allEntries) {
    playerIdsSet.add(e.playerId);
    const list = entriesByRound.get(e.partyRoundId) ?? [];
    list.push(e);
    entriesByRound.set(e.partyRoundId, list);
  }

  const playerIds = Array.from(playerIdsSet);
  const playerRows =
    playerIds.length > 0
      ? await tx
          .select({
            id: players.id,
            playerCode: players.playerCode,
            nickname: players.nickname,
          })
          .from(players)
          .where(inArray(players.id, playerIds))
      : [];
  const playerMap = new Map(playerRows.map((p) => [p.id, p]));

  const stats = new Map<
    string,
    { points: number; survivedCount: number; currentStreak: number }
  >();

  for (const r of allRounds) {
    const rObj = safeParseJsonObject(r.resultsJson);
    const hiddenSet =
      r.id === latestRoundId ? latestHiddenSet : new Set(getHiddenIds(rObj));
    const winnerEntryId =
      r.id === latestRoundId
        ? latestWinnerEntryId
        : typeof rObj.winnerEntryId === "string"
          ? rObj.winnerEntryId
          : null;

    const rEntries = entriesByRound.get(r.id) ?? [];
    for (const entry of rEntries) {
      const verdictObj = safeParseJsonObject(entry.verdictJson);
      const isHidden =
        hiddenSet.has(entry.id) ||
        verdictObj.hiddenByHost === true ||
        (verdictObj.flaggedUnsafe === true && verdictObj.hiddenByHost !== false);
      const verdict = parseDeathByAiVerdict(verdictObj);

      const cur = stats.get(entry.playerId) ?? {
        points: 0,
        survivedCount: 0,
        currentStreak: 0,
      };

      if (!isHidden && verdict?.survived) {
        cur.survivedCount += 1;
        cur.currentStreak += 1;
        cur.points += 100;
        if (cur.currentStreak > 1) {
          cur.points += 25;
        }
      } else {
        cur.currentStreak = 0;
      }

      if (!isHidden && winnerEntryId && entry.id === winnerEntryId) {
        cur.points += 50;
      }

      stats.set(entry.playerId, cur);
    }
  }

  return Array.from(stats.entries())
    .map(([playerId, s]) => {
      const p = playerMap.get(playerId);
      return {
        playerId,
        playerCode: p?.playerCode ?? "????",
        nickname: p?.nickname ?? "Explorer",
        points: s.points,
        survivedCount: s.survivedCount,
        currentStreak: s.currentStreak,
      };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if ((b.survivedCount ?? 0) !== (a.survivedCount ?? 0)) {
        return (b.survivedCount ?? 0) - (a.survivedCount ?? 0);
      }
      return a.nickname.localeCompare(b.nickname);
    })
    .slice(0, 10);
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
          safeScreenActive: false,
          hiddenEntryIds: [],
          votesByPlayerId: {},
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
    const currentResults = safeParseJsonObject(round.resultsJson);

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
      const hiddenEntryIds = new Set(getHiddenIds(currentResults));
      for (const v of judged.verdicts) {
        if (v.flaggedUnsafe) {
          hiddenEntryIds.add(v.entryId);
        }
      }
      const firstVisible = rawEntries.find((e) => !hiddenEntryIds.has(e.id));
      const doneAt = Date.now();

      await db.transaction(async (tx) => {
        for (const entry of rawEntries) {
          const prevVerdictObj = safeParseJsonObject(entry.verdictJson);
          const verdict = verdictByEntryId.get(entry.id);
          if (verdict) {
            const hiddenByHost = prevVerdictObj.hiddenByHost === true;
            if (hiddenByHost) {
              hiddenEntryIds.add(entry.id);
            }
            await tx
              .update(partyEntries)
              .set({
                verdictJson: JSON.stringify({
                  ...verdict,
                  hiddenByHost,
                }),
              })
              .where(eq(partyEntries.id, entry.id));
          }
        }

        await tx
          .update(partyRounds)
          .set({
            phase: "reveal",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              ...currentResults,
              verdicts: judged.verdicts,
              hiddenEntryIds: Array.from(hiddenEntryIds),
              spotlightEntryId: firstVisible?.id ?? null,
              winnerEntryId: null,
              safeScreenActive: false,
              votesByPlayerId: {},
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

        const hiddenSet = new Set(getHiddenIds(currentResults));
        for (const e of rawEntries) {
          const vObj = safeParseJsonObject(e.verdictJson);
          if (vObj.hiddenByHost === true) hiddenSet.add(e.id);
        }

        const votesByPlayerRaw = currentResults.votesByPlayerId;
        const voteCounts = new Map<string, number>();
        if (
          votesByPlayerRaw &&
          typeof votesByPlayerRaw === "object" &&
          !Array.isArray(votesByPlayerRaw)
        ) {
          for (const target of Object.values(votesByPlayerRaw as Record<string, unknown>)) {
            if (typeof target === "string" && !hiddenSet.has(target)) {
              voteCounts.set(target, (voteCounts.get(target) ?? 0) + 1);
            }
          }
        } else {
          for (const e of rawEntries) {
            if (!hiddenSet.has(e.id)) {
              voteCounts.set(e.id, e.voteCount);
            }
          }
        }

        for (const e of rawEntries) {
          const count = hiddenSet.has(e.id) ? 0 : (voteCounts.get(e.id) ?? 0);
          if (count !== e.voteCount) {
            await tx
              .update(partyEntries)
              .set({ voteCount: count })
              .where(eq(partyEntries.id, e.id));
          }
        }

        const visibleEntries = rawEntries.filter((e) => !hiddenSet.has(e.id));
        const sorted = [...visibleEntries].sort((a, b) => {
          const cA = voteCounts.get(a.id) ?? 0;
          const cB = voteCounts.get(b.id) ?? 0;
          if (cB !== cA) return cB - cA;
          const vA = parseDeathByAiVerdict(safeParseJsonObject(a.verdictJson));
          const vB = parseDeathByAiVerdict(safeParseJsonObject(b.verdictJson));
          const sA = vA?.survived ? 1 : 0;
          const sB = vB?.survived ? 1 : 0;
          if (sB !== sA) return sB - sA;
          return a.createdAt - b.createdAt;
        });

        const winner = sorted[0] ?? null;
        const leaderboard = await computeDeathByAiLeaderboard(
          tx,
          game.id,
          round.id,
          winner?.id ?? null,
          hiddenSet
        );

        await tx
          .update(partyRounds)
          .set({
            phase: "results",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              ...currentResults,
              hiddenEntryIds: Array.from(hiddenSet),
              winnerEntryId: winner?.id ?? null,
              spotlightEntryId: winner?.id ?? currentResults.spotlightEntryId ?? null,
              leaderboard,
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

  async moderateEntry({ partyGameId, entryId, hidden }) {
    const { round } = await getActiveGameAndRound(partyGameId);
    const now = Date.now();

    await db.transaction(async (tx) => {
      const [entry] = await tx
        .select()
        .from(partyEntries)
        .where(
          and(eq(partyEntries.id, entryId), eq(partyEntries.partyRoundId, round.id))
        )
        .limit(1);

      if (!entry) {
        throw new Error("Entry not found in active round");
      }

      const prevVerdict = safeParseJsonObject(entry.verdictJson);
      await tx
        .update(partyEntries)
        .set({
          verdictJson: JSON.stringify({
            ...prevVerdict,
            hiddenByHost: hidden,
          }),
        })
        .where(eq(partyEntries.id, entry.id));

      const currentResults = safeParseJsonObject(round.resultsJson);
      const hiddenSet = new Set(getHiddenIds(currentResults));
      if (hidden) {
        hiddenSet.add(entryId);
      } else {
        hiddenSet.delete(entryId);
      }

      let nextSpotlight =
        typeof currentResults.spotlightEntryId === "string"
          ? currentResults.spotlightEntryId
          : null;

      if (hidden && nextSpotlight === entryId) {
        const allEntries = await tx
          .select({ id: partyEntries.id })
          .from(partyEntries)
          .where(eq(partyEntries.partyRoundId, round.id))
          .orderBy(asc(partyEntries.createdAt));
        const nextVisible = allEntries.find((e) => !hiddenSet.has(e.id));
        nextSpotlight = nextVisible?.id ?? null;
      }

      await tx
        .update(partyRounds)
        .set({
          resultsJson: JSON.stringify({
            ...currentResults,
            hiddenEntryIds: Array.from(hiddenSet),
            spotlightEntryId: nextSpotlight,
          }),
          updatedAt: now,
        })
        .where(eq(partyRounds.id, round.id));
    });
  },

  async toggleSafeScreen({ partyGameId, active }) {
    const { round } = await getActiveGameAndRound(partyGameId);
    const currentResults = safeParseJsonObject(round.resultsJson);

    await db
      .update(partyRounds)
      .set({
        resultsJson: JSON.stringify({
          ...currentResults,
          safeScreenActive: active,
        }),
        updatedAt: Date.now(),
      })
      .where(eq(partyRounds.id, round.id));
  },

  async generateLivePrompt({ theme, usedPromptIds }) {
    const generated = await generateDeathByAiScenario({ theme, usedPromptIds });
    return {
      promptId: generated.id,
      customPrompt: generated.scenario,
      prompt: generated,
    };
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
          safeScreenActive: false,
          hiddenEntryIds: [],
          votesByPlayerId: {},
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
