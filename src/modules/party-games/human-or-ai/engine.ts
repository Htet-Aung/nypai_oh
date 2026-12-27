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
  generateHumanOrAiPrompt,
  screenAndGenerateHumanOrAiRound,
} from "@/lib/ai/human-or-ai-service";
import { pickNextHumanOrAiPrompt } from "@/modules/party-games/human-or-ai/prompts";
import {
  parseHumanOrAiPayload,
  parseHumanOrAiPrompt,
} from "@/modules/party-games/human-or-ai/schema";
import type { PartyGameServerEngine } from "@/modules/party-games/server-engines";
import {
  partyGameConfigSchema,
  type HumanOrAiLineupCardDTO,
  type PartyGameConfig,
  type PartyLeaderboardEntryDTO,
} from "@/types/party-game";

const SLOT_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const MAX_HUMAN_CARDS_IN_LINEUP = 5;
const AI_CARD_ID = "ai_impostor_1";
const REHEARSAL_DECOY_CARD_ID = "rehearsal_decoy_1";

function parseConfig(raw: string): PartyGameConfig {
  const obj = safeParseJsonObject(raw);
  const parsed = partyGameConfigSchema.safeParse(obj);
  return parsed.success ? parsed.data : partyGameConfigSchema.parse({});
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function relabelCards(cards: HumanOrAiLineupCardDTO[]): HumanOrAiLineupCardDTO[] {
  return cards.map((card, idx) => ({
    ...card,
    slotLabel: SLOT_LABELS[idx] ?? String(idx + 1),
  }));
}

function getStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

function getLineupArray(raw: unknown): HumanOrAiLineupCardDTO[] {
  return Array.isArray(raw) ? (raw as HumanOrAiLineupCardDTO[]) : [];
}

function getVotesMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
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

function makeHumanCard(args: {
  entryId: string;
  playerId: string;
  playerCode: string;
  nickname: string;
  text: string;
}): HumanOrAiLineupCardDTO {
  return {
    cardId: `card_${args.entryId}`,
    slotLabel: "A",
    text: args.text,
    voteCount: 0,
    isAi: false,
    entryId: args.entryId,
    playerId: args.playerId,
    playerCode: args.playerCode,
    nickname: args.nickname,
  };
}

async function computeHumanOrAiLeaderboard(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partyGameId: string,
  latestRoundId: string,
  latestResultsObj: Record<string, unknown>
): Promise<{ leaderboard: PartyLeaderboardEntryDTO[]; roundPoints: Map<string, number> }> {
  const allRounds = await tx
    .select()
    .from(partyRounds)
    .where(eq(partyRounds.partyGameId, partyGameId))
    .orderBy(asc(partyRounds.roundNumber));

  const stats = new Map<
    string,
    { points: number; caughtAiCount: number; fooledVotesCount: number }
  >();
  const latestRoundPoints = new Map<string, number>();

  for (const r of allRounds) {
    const isLatest = r.id === latestRoundId;
    if (!isLatest && r.phase !== "results") continue;

    const rObj = isLatest ? latestResultsObj : safeParseJsonObject(r.resultsJson);
    const lineup = getLineupArray(rObj.lineup);
    const detectiveIds = getStringArray(rObj.detectivePlayerIds);

    for (const pid of detectiveIds) {
      const cur = stats.get(pid) ?? { points: 0, caughtAiCount: 0, fooledVotesCount: 0 };
      cur.points += 100;
      cur.caughtAiCount += 1;
      stats.set(pid, cur);
      if (isLatest) {
        latestRoundPoints.set(pid, (latestRoundPoints.get(pid) ?? 0) + 100);
      }
    }

    for (const card of lineup) {
      if (!card.isAi && card.playerId && card.voteCount > 0) {
        const bluffBonus = card.voteCount * 50;
        const cur = stats.get(card.playerId) ?? {
          points: 0,
          caughtAiCount: 0,
          fooledVotesCount: 0,
        };
        cur.points += bluffBonus;
        cur.fooledVotesCount += card.voteCount;
        stats.set(card.playerId, cur);
        if (isLatest) {
          latestRoundPoints.set(
            card.playerId,
            (latestRoundPoints.get(card.playerId) ?? 0) + bluffBonus
          );
        }
      }
    }
  }

  const playerIds = Array.from(stats.keys());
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

  const leaderboard = Array.from(stats.entries())
    .map(([playerId, s]) => {
      const p = playerMap.get(playerId);
      return {
        playerId,
        playerCode: p?.playerCode ?? "????",
        nickname: p?.nickname ?? "Explorer",
        points: s.points,
        caughtAiCount: s.caughtAiCount,
        fooledVotesCount: s.fooledVotesCount,
      };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if ((b.caughtAiCount ?? 0) !== (a.caughtAiCount ?? 0)) {
        return (b.caughtAiCount ?? 0) - (a.caughtAiCount ?? 0);
      }
      if ((b.fooledVotesCount ?? 0) !== (a.fooledVotesCount ?? 0)) {
        return (b.fooledVotesCount ?? 0) - (a.fooledVotesCount ?? 0);
      }
      return a.nickname.localeCompare(b.nickname);
    })
    .slice(0, 10);

  return { leaderboard, roundPoints: latestRoundPoints };
}

export const humanOrAiEngine: PartyGameServerEngine = {
  slug: "human_or_ai",

  async startGame({ sessionId, config, customPrompt, promptId }) {
    const now = Date.now();
    const validatedConfig = partyGameConfigSchema.parse(config ?? {});
    const prompt = pickNextHumanOrAiPrompt([], customPrompt, promptId);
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
        gameSlug: "human_or_ai",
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
          lineupPublishedToTv: false,
          lineup: [],
          reserveEntryIds: [],
          aiCardId: null,
          hiddenEntryIds: [],
          safeScreenActive: false,
          votesByPlayerId: {},
          fooledPercent: null,
          detectivePlayerIds: [],
          topBlufferCardId: null,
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
      const prompt = parseHumanOrAiPrompt(safeParseJsonObject(round.promptJson));

      const aiInputs = rawEntries.map((entry) => {
        const payload = parseHumanOrAiPayload(safeParseJsonObject(entry.payloadJson));
        return {
          entryId: entry.id,
          responseText: payload?.responseText ?? "",
        };
      });

      const screened = await screenAndGenerateHumanOrAiRound({
        sessionId: game.sessionId,
        prompt,
        entries: aiInputs,
      });

      const decisionById = new Map(screened.screenings.map((s) => [s.entryId, s]));
      const hiddenEntryIds = new Set(getStringArray(currentResults.hiddenEntryIds));
      const safeHumanEntries: typeof rawEntries = [];

      await db.transaction(async (tx) => {
        for (const entry of rawEntries) {
          const prevVerdict = safeParseJsonObject(entry.verdictJson);
          const hiddenByHost = prevVerdict.hiddenByHost === true;
          const decision = decisionById.get(entry.id);
          const flaggedUnsafe = decision ? !decision.isSafeForTv : false;

          if (flaggedUnsafe || hiddenByHost) {
            hiddenEntryIds.add(entry.id);
          } else {
            safeHumanEntries.push(entry);
          }

          await tx
            .update(partyEntries)
            .set({
              verdictJson: JSON.stringify({
                ...prevVerdict,
                flaggedUnsafe,
                safetyReason: decision?.safetyReason,
                hiddenByHost,
              }),
            })
            .where(eq(partyEntries.id, entry.id));
        }

        const shuffledHumans = shuffle(safeHumanEntries);
        const pickedHumans = shuffledHumans.slice(0, MAX_HUMAN_CARDS_IN_LINEUP);
        const reserveEntryIds = shuffledHumans
          .slice(MAX_HUMAN_CARDS_IN_LINEUP)
          .map((e) => e.id);

        const cards: HumanOrAiLineupCardDTO[] = pickedHumans.map((e) => {
          const p = playerMap.get(e.playerId);
          const payload = parseHumanOrAiPayload(safeParseJsonObject(e.payloadJson));
          return makeHumanCard({
            entryId: e.id,
            playerId: e.playerId,
            playerCode: p?.playerCode ?? "????",
            nickname: p?.nickname ?? "Explorer",
            text: payload?.responseText ?? "",
          });
        });

        // Solo rehearsal fallback: include 1 safe decoy so voting has >=2 cards.
        if (cards.length === 0) {
          cards.push({
            cardId: REHEARSAL_DECOY_CARD_ID,
            slotLabel: "A",
            text:
              prompt.fallbackDecoyAnswer ??
              "Probably because someone unplugged the Wi-Fi to charge their phone.",
            voteCount: 0,
            isAi: false,
            entryId: null,
            playerId: null,
            playerCode: "0000",
            nickname: "Sample Explorer",
          });
        }

        cards.push({
          cardId: AI_CARD_ID,
          slotLabel: "B",
          text: screened.aiImpostorAnswer,
          voteCount: 0,
          isAi: true,
          entryId: null,
          playerId: null,
          playerCode: "BOT",
          nickname: "AI Impostor",
        });

        const finalLineup = relabelCards(shuffle(cards));

        await tx
          .update(partyRounds)
          .set({
            phase: "reveal",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              ...currentResults,
              lineupPublishedToTv: false,
              lineup: finalLineup,
              reserveEntryIds,
              aiCardId: AI_CARD_ID,
              hiddenEntryIds: Array.from(hiddenEntryIds),
              safeScreenActive: false,
              votesByPlayerId: {},
              fooledPercent: null,
              detectivePlayerIds: [],
              topBlufferCardId: null,
            }),
            updatedAt: Date.now(),
          })
          .where(eq(partyRounds.id, round.id));
      });

      return {
        previousPhase: round.phase,
        nextPhase: "reveal",
        roundId: round.id,
        usedFallback: screened.usedFallback,
      };
    }

    if (round.phase === "reveal") {
      await db
        .update(partyRounds)
        .set({
          phase: "voting",
          phaseEndsAt: now + config.voteSeconds * 1000,
          resultsJson: JSON.stringify({
            ...currentResults,
            lineupPublishedToTv: true,
          }),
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
        const lineup = getLineupArray(currentResults.lineup);
        const validCardIds = new Set(lineup.map((c) => c.cardId));
        const votesByPlayerId = getVotesMap(currentResults.votesByPlayerId);
        const aiCardId =
          typeof currentResults.aiCardId === "string"
            ? currentResults.aiCardId
            : AI_CARD_ID;

        const counts = new Map<string, number>();
        const detectivePlayerIds: string[] = [];
        let totalVotes = 0;

        for (const [playerId, targetCardId] of Object.entries(votesByPlayerId)) {
          if (!validCardIds.has(targetCardId)) continue;
          totalVotes += 1;
          counts.set(targetCardId, (counts.get(targetCardId) ?? 0) + 1);
          if (targetCardId === aiCardId) {
            detectivePlayerIds.push(playerId);
          }
        }

        const updatedLineup = lineup.map((card) => ({
          ...card,
          voteCount: counts.get(card.cardId) ?? 0,
        }));

        const fooledPercent =
          totalVotes > 0
            ? Math.round(((totalVotes - detectivePlayerIds.length) / totalVotes) * 100)
            : 0;

        const humanCardsWithVotes = updatedLineup
          .filter((c) => !c.isAi && c.entryId && c.voteCount > 0)
          .sort((a, b) => b.voteCount - a.voteCount);
        const topBlufferCard = humanCardsWithVotes[0] ?? null;

        const nextResultsBase: Record<string, unknown> = {
          ...currentResults,
          lineupPublishedToTv: true,
          lineup: updatedLineup,
          aiCardId,
          fooledPercent,
          detectivePlayerIds,
          topBlufferCardId: topBlufferCard?.cardId ?? null,
        };

        const { leaderboard, roundPoints } = await computeHumanOrAiLeaderboard(
          tx,
          game.id,
          round.id,
          nextResultsBase
        );

        await tx
          .update(partyRounds)
          .set({
            phase: "results",
            phaseEndsAt: null,
            resultsJson: JSON.stringify({
              ...nextResultsBase,
              leaderboard,
            }),
            updatedAt: now,
          })
          .where(eq(partyRounds.id, round.id));

        if (config.bonusPointsEnabled === true && config.bonusPointsPerWin > 0) {
          let maxRoundPts = 0;
          for (const pts of roundPoints.values()) {
            if (pts > maxRoundPts) maxRoundPts = pts;
          }
          if (maxRoundPts > 0) {
            for (const [playerId, pts] of roundPoints.entries()) {
              if (pts === maxRoundPts) {
                await tx
                  .update(players)
                  .set({
                    waitingRoomBonusPoints: sql`${players.waitingRoomBonusPoints} + ${config.bonusPointsPerWin}`,
                  })
                  .where(eq(players.id, playerId));
              }
            }
          }
        }

        return topBlufferCard?.entryId ?? null;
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
      const hiddenSet = new Set(getStringArray(currentResults.hiddenEntryIds));
      if (hidden) {
        hiddenSet.add(entryId);
      } else {
        hiddenSet.delete(entryId);
      }

      let lineup = getLineupArray(currentResults.lineup);
      let reserveEntryIds = getStringArray(currentResults.reserveEntryIds);
      const votesByPlayerId = getVotesMap(currentResults.votesByPlayerId);

      if (round.phase === "reveal" || round.phase === "voting") {
        if (hidden) {
          const removedCard = lineup.find((c) => c.entryId === entryId);
          lineup = lineup.filter((c) => c.entryId !== entryId);
          reserveEntryIds = reserveEntryIds.filter((id) => id !== entryId);

          if (removedCard) {
            for (const [pid, target] of Object.entries(votesByPlayerId)) {
              if (target === removedCard.cardId) {
                delete votesByPlayerId[pid];
              }
            }
          }

          // Backfill from reserve pool if available.
          while (lineup.length < MAX_HUMAN_CARDS_IN_LINEUP + 1 && reserveEntryIds.length > 0) {
            const candidateId = reserveEntryIds.shift()!;
            if (hiddenSet.has(candidateId)) continue;
            const [resEntry] = await tx
              .select()
              .from(partyEntries)
              .where(eq(partyEntries.id, candidateId))
              .limit(1);
            if (!resEntry) continue;
            const resVerdict = safeParseJsonObject(resEntry.verdictJson);
            if (resVerdict.hiddenByHost === true) continue;
            const [resPlayer] = await tx
              .select({
                id: players.id,
                playerCode: players.playerCode,
                nickname: players.nickname,
              })
              .from(players)
              .where(eq(players.id, resEntry.playerId))
              .limit(1);
            const payload = parseHumanOrAiPayload(safeParseJsonObject(resEntry.payloadJson));
            if (payload) {
              lineup.push(
                makeHumanCard({
                  entryId: resEntry.id,
                  playerId: resEntry.playerId,
                  playerCode: resPlayer?.playerCode ?? "????",
                  nickname: resPlayer?.nickname ?? "Explorer",
                  text: payload.responseText,
                })
              );
              break;
            }
          }

          const counts = new Map<string, number>();
          for (const target of Object.values(votesByPlayerId)) {
            counts.set(target, (counts.get(target) ?? 0) + 1);
          }
          lineup = relabelCards(
            lineup.map((c) => ({ ...c, voteCount: counts.get(c.cardId) ?? 0 }))
          );
        } else {
          const alreadyInLineup = lineup.some((c) => c.entryId === entryId);
          if (!alreadyInLineup) {
            reserveEntryIds = reserveEntryIds.filter((id) => id !== entryId);
            if (lineup.length < MAX_HUMAN_CARDS_IN_LINEUP + 1) {
              const [resPlayer] = await tx
                .select({
                  id: players.id,
                  playerCode: players.playerCode,
                  nickname: players.nickname,
                })
                .from(players)
                .where(eq(players.id, entry.playerId))
                .limit(1);
              const payload = parseHumanOrAiPayload(safeParseJsonObject(entry.payloadJson));
              if (payload) {
                lineup = relabelCards([
                  ...lineup,
                  makeHumanCard({
                    entryId: entry.id,
                    playerId: entry.playerId,
                    playerCode: resPlayer?.playerCode ?? "????",
                    nickname: resPlayer?.nickname ?? "Explorer",
                    text: payload.responseText,
                  }),
                ]);
              }
            } else {
              reserveEntryIds.unshift(entryId);
            }
          }
        }
      }

      await tx
        .update(partyRounds)
        .set({
          resultsJson: JSON.stringify({
            ...currentResults,
            lineup,
            reserveEntryIds,
            hiddenEntryIds: Array.from(hiddenSet),
            votesByPlayerId,
          }),
          updatedAt: now,
        })
        .where(eq(partyRounds.id, round.id));
    });
  },

  async publishLineup({ partyGameId, published }) {
    const { round } = await getActiveGameAndRound(partyGameId);
    const currentResults = safeParseJsonObject(round.resultsJson);
    await db
      .update(partyRounds)
      .set({
        resultsJson: JSON.stringify({
          ...currentResults,
          lineupPublishedToTv: published,
        }),
        updatedAt: Date.now(),
      })
      .where(eq(partyRounds.id, round.id));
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
    const generated = await generateHumanOrAiPrompt({ theme, usedPromptIds });
    return {
      promptId: generated.id,
      customPrompt: generated.prompt,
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
    const prompt = pickNextHumanOrAiPrompt(usedPromptIds, customPrompt, promptId);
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
          lineupPublishedToTv: false,
          lineup: [],
          reserveEntryIds: [],
          aiCardId: null,
          hiddenEntryIds: [],
          safeScreenActive: false,
          votesByPlayerId: {},
          fooledPercent: null,
          detectivePlayerIds: [],
          topBlufferCardId: null,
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
