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

export interface PartyModerationInfo {
  flaggedUnsafe: boolean;
  safetyReason?: string;
  hiddenByHost: boolean;
}

export interface PartyLeaderboardEntryDTO {
  playerId: string;
  playerCode: string;
  nickname: string;
  points: number;
  survivedCount?: number;
  currentStreak?: number;
  caughtAiCount?: number;
  fooledVotesCount?: number;
}

export interface PartyPromptOption {
  id: string;
  category: string;
  title: string;
  preview: string;
}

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
  flaggedUnsafe?: boolean;
  safetyReason?: string;
}

export interface HumanOrAiPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
  maxChars: number;
  fallbackAiAnswer: string;
  fallbackDecoyAnswer?: string;
}

export const humanOrAiPayloadSchema = z.object({
  responseText: z.string().trim().min(2, "Enter your answer").max(140),
});
export type HumanOrAiPayload = z.infer<typeof humanOrAiPayloadSchema>;

export interface HumanOrAiLineupCardDTO {
  cardId: string;
  slotLabel: string;
  text: string;
  voteCount: number;
  isMine?: boolean;
  isAi?: boolean;
  entryId?: string | null;
  playerId?: string | null;
  playerCode?: string | null;
  nickname?: string | null;
}

export interface PartyRoundDTO {
  id: string;
  partyGameId: string;
  roundNumber: number;
  phase: PartyRoundPhase;
  prompt: DeathByAiPrompt | HumanOrAiPrompt | Record<string, unknown>;
  results: {
    verdicts?: DeathByAiVerdict[];
    spotlightEntryId?: string | null;
    winnerEntryId?: string | null;
    safeScreenActive?: boolean;
    hiddenEntryIds?: string[];
    leaderboard?: PartyLeaderboardEntryDTO[];
    lineupPublishedToTv?: boolean;
    lineup?: HumanOrAiLineupCardDTO[];
    aiCardId?: string | null;
    fooledPercent?: number | null;
    detectivePlayerIds?: string[];
    topBlufferCardId?: string | null;
    myVotedTargetId?: string | null;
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
  payload: DeathByAiPayload | HumanOrAiPayload | Record<string, unknown>;
  verdict: DeathByAiVerdict | Record<string, unknown> | null;
  votedForEntryId: string | null;
  voteCount: number;
  createdAt: number;
  moderation?: PartyModerationInfo;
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
  myVotedTargetId: string | null;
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
  shortTitle: string;
  description: string;
  recommendedPlayersLabel: string;
  minRequiredToLaunch: number;
  promptOptions: PartyPromptOption[];
  customPromptLabel: string;
  customPromptPlaceholder: string;
  supportsLivePromptGen: boolean;
  TvView: ComponentType<PartyTvProps>;
  PhoneView: ComponentType<PartyPhoneProps>;
}
