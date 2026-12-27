import { deathByAiEngine } from "@/modules/party-games/death-by-ai/engine";
import { humanOrAiEngine } from "@/modules/party-games/human-or-ai/engine";
import type { PartyGameConfig } from "@/types/party-game";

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
  moderateEntry(params: {
    partyGameId: string;
    entryId: string;
    hidden: boolean;
  }): Promise<void>;
  toggleSafeScreen(params: {
    partyGameId: string;
    active: boolean;
  }): Promise<void>;
  publishLineup?(params: {
    partyGameId: string;
    published: boolean;
  }): Promise<void>;
  generateLivePrompt?(params: {
    theme?: string;
    usedPromptIds: string[];
  }): Promise<{ promptId: string; customPrompt: string; prompt: unknown }>;
}

const SERVER_ENGINES: Record<string, PartyGameServerEngine> = {
  death_by_ai: deathByAiEngine,
  human_or_ai: humanOrAiEngine,
};

export function getPartyGameServerEngine(
  gameSlug: string
): PartyGameServerEngine | null {
  return SERVER_ENGINES[gameSlug] ?? null;
}

export function listPartyGameSlugs(): string[] {
  return Object.keys(SERVER_ENGINES);
}
