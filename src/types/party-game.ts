import type { ComponentType } from "react";
import { z } from "zod";

export type PartyGameStatus = "active" | "ended";

export type PartyRoundPhase =
  | "prompting"
  | "submitting"
  | "judging"
  | "reveal"
  | "voting"
  | "results";

export const partyGameConfigSchema = z.object({
  bonusPointsEnabled: z.boolean().default(false),
  bonusPointsPerWin: z.number().int().min(0).max(500).default(25),
  submitSeconds: z.number().int().min(15).max(180).default(50),
  voteSeconds: z.number().int().min(10).max(120).default(30),
});
export type PartyGameConfig = z.infer<typeof partyGameConfigSchema>;

export interface DeathByAiPrompt {
  id: string;
  category?: string;
  title: string;
  scenario: string;
  maxChars: number;
}

export const deathByAiPayloadSchema = z.object({
  survivalPlan: z.string().trim().min(2, "Enter your survival plan").max(160),
});
export type DeathByAiPayload = z.infer<typeof deathByAiPayloadSchema>;

export interface DeathByAiVerdict {
  entryId: string;
  playerCode?: string;
  nickname?: string;
  survived: boolean;
  headline: string;
  story: string;
  tone?: "triumph" | "chaos" | "hilarious_demise";
}

export interface PartyRoundDTO {
  id: string;
  partyGameId: string;
  roundNumber: number;
  phase: PartyRoundPhase;
  prompt: DeathByAiPrompt | Record<string, unknown>;
  results: {
    verdicts?: DeathByAiVerdict[];
    spotlightEntryId?: string | null;
    winnerEntryId?: string | null;
  };
  phaseEndsAt: number | null;
  submissionCount: number;
  totalVoteCount: number;
}

export interface PartyEntryDTO {
  id: string;
  partyRoundId: string;
  playerId: string;
  playerCode: string;
  nickname: string;
  payload: DeathByAiPayload | Record<string, unknown>;
  verdict: DeathByAiVerdict | Record<string, unknown> | null;
  votedForEntryId: string | null;
  voteCount: number;
  createdAt: number;
}

export interface ActivePartyGameSummaryDTO {
  id: string;
  sessionId: string;
  gameSlug: string;
  title: string;
  status: PartyGameStatus;
  currentRoundNumber: number;
  config: PartyGameConfig;
  currentRound: PartyRoundDTO | null;
}

export interface PartyTvProps {
  sessionId: string;
  game: ActivePartyGameSummaryDTO;
  entries: PartyEntryDTO[];
  waitingCount: number;
  serverNow: number;
}

export interface PartyPhoneProps {
  game: ActivePartyGameSummaryDTO;
  myEntry: PartyEntryDTO | null;
  entries: PartyEntryDTO[];
  waitingCount: number;
  serverNow: number;
  onSubmitPlan: (payload: Record<string, unknown>) => Promise<{
    ok: boolean;
    errorMessage?: string;
  }>;
  onVote: (entryId: string) => Promise<{
    ok: boolean;
    errorMessage?: string;
  }>;
}

export interface PartyGameDefinition {
  slug: string;
  title: string;
  description: string;
  recommendedPlayersLabel: string;
  minRequiredToLaunch: number;
  TvView: ComponentType<PartyTvProps>;
  PhoneView: ComponentType<PartyPhoneProps>;
}
