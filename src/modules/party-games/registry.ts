import { DeathByAiPhoneView } from "@/modules/party-games/death-by-ai/PhoneView";
import { DEATH_BY_AI_PROMPTS } from "@/modules/party-games/death-by-ai/prompts";
import { DeathByAiTvView } from "@/modules/party-games/death-by-ai/TvView";
import { HumanOrAiPhoneView } from "@/modules/party-games/human-or-ai/PhoneView";
import { HUMAN_OR_AI_PROMPTS } from "@/modules/party-games/human-or-ai/prompts";
import { HumanOrAiTvView } from "@/modules/party-games/human-or-ai/TvView";
import type { PartyGameDefinition } from "@/types/party-game";

export const PARTY_GAME_REGISTRY: Record<string, PartyGameDefinition> = {
  death_by_ai: {
    slug: "death_by_ai",
    title: "Death by AI: SIT Party Arena Edition",
    shortTitle: "Death by AI",
    description:
      "Pitch a 160-character PG survival plan for a campus sci-fi crisis. Gemini judges who survives with dramatic 1-by-1 reveals and multi-round streaks.",
    recommendedPlayersLabel: "Best with 4-40 players (no minimum lockout)",
    minRequiredToLaunch: 0,
    promptOptions: DEATH_BY_AI_PROMPTS.map((p) => ({
      id: p.id,
      category: p.category ?? "SIT Crisis",
      title: p.title,
      preview: p.scenario,
    })),
    customPromptLabel: "Optional Custom Crisis",
    customPromptPlaceholder: "Or type a live PG room crisis (min 6 chars)...",
    supportsLivePromptGen: true,
    TvView: DeathByAiTvView,
    PhoneView: DeathByAiPhoneView,
  },
  human_or_ai: {
    slug: "human_or_ai",
    title: "Human or AI? (Turing Bluff)",
    shortTitle: "Human or AI?",
    description:
      "Everyone writes a witty 1-liner while Gemini secretly plants 1 AI impostor card. Host checks the lineup privately, then the room votes to unmask the bot!",
    recommendedPlayersLabel: "Best with 4-40 players (1+ works for rehearsal)",
    minRequiredToLaunch: 0,
    promptOptions: HUMAN_OR_AI_PROMPTS.map((p) => ({
      id: p.id,
      category: p.category,
      title: p.title,
      preview: p.prompt,
    })),
    customPromptLabel: "Optional Custom Prompt",
    customPromptPlaceholder: "Or type a live PG bluff question (min 6 chars)...",
    supportsLivePromptGen: true,
    TvView: HumanOrAiTvView,
    PhoneView: HumanOrAiPhoneView,
  },
};

export function getPartyGameDefinition(slug: string): PartyGameDefinition | null {
  return PARTY_GAME_REGISTRY[slug] ?? null;
}

export function listPartyGameDefinitions(): PartyGameDefinition[] {
  return Object.values(PARTY_GAME_REGISTRY);
}
