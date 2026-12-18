import {
  deathByAiEngine,
  type PartyGameServerEngine,
} from "@/modules/party-games/death-by-ai/engine";

const SERVER_ENGINES: Record<string, PartyGameServerEngine> = {
  death_by_ai: deathByAiEngine,
};

export function getPartyGameServerEngine(
  gameSlug: string
): PartyGameServerEngine | null {
  return SERVER_ENGINES[gameSlug] ?? null;
}

export function listPartyGameSlugs(): string[] {
  return Object.keys(SERVER_ENGINES);
}
