import { DeathByAiPhoneView } from "@/modules/party-games/death-by-ai/PhoneView";
import { DeathByAiTvView } from "@/modules/party-games/death-by-ai/TvView";
import type { PartyGameDefinition } from "@/types/party-game";

export const PARTY_GAME_REGISTRY: Record<string, PartyGameDefinition> = {
  death_by_ai: {
    slug: "death_by_ai",
    title: "Death by AI: SIT Waiting Room Edition",
    description:
      "Pitch a 160-character survival plan for a campus sci-fi crisis. Gemini AI judges who survives and the room votes for the funniest escape.",
    recommendedPlayersLabel: "Best with 4-40 players (no minimum lockout)",
    minRequiredToLaunch: 0,
    TvView: DeathByAiTvView,
    PhoneView: DeathByAiPhoneView,
  },
};

export function getPartyGameDefinition(slug: string): PartyGameDefinition | null {
  return PARTY_GAME_REGISTRY[slug] ?? null;
}

export function listPartyGameDefinitions(): PartyGameDefinition[] {
  return Object.values(PARTY_GAME_REGISTRY);
}
