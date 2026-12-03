import type { RewardTierDTO, TierEvaluationResult } from "@/types/api";

export interface EvaluateTierInput {
  solvedBeforeCutoffCount: number;
  aiAssistedCluesCount: number;
  tiers: RewardTierDTO[];
}

/**
 * Pure deterministic reward-tier evaluation engine.
 * Active tiers are evaluated in descending priority order; the highest-priority
 * matching rule wins.
 */
export function evaluatePlayerTier({
  solvedBeforeCutoffCount,
  aiAssistedCluesCount,
  tiers,
}: EvaluateTierInput): TierEvaluationResult {
  const activeTiers = tiers
    .filter((t) => t.isActive)
    .sort((a, b) => b.priority - a.priority);

  const topTier = activeTiers[0] ?? null;
  const topTierMaxAiClues = topTier ? topTier.maxAiAssistedClues : null;

  const currentTier =
    activeTiers.find(
      (tier) =>
        solvedBeforeCutoffCount >= tier.minCluesSolved &&
        aiAssistedCluesCount <= tier.maxAiAssistedClues
    ) ?? null;

  // Find the lowest-bar better tier (higher priority than current) whose AI cap
  // the player still qualifies for, so the UI can show "X more clues for <Tier>".
  const betterEligibleTiers = activeTiers.filter((tier) => {
    const isHigherPriority = currentTier ? tier.priority > currentTier.priority : true;
    return (
      isHigherPriority &&
      tier.minCluesSolved > solvedBeforeCutoffCount &&
      aiAssistedCluesCount <= tier.maxAiAssistedClues
    );
  });

  // Pick the closest upcoming milestone (smallest minCluesSolved among better tiers)
  betterEligibleTiers.sort((a, b) => a.minCluesSolved - b.minCluesSolved);
  const nextTier = betterEligibleTiers[0] ?? null;

  const cluesNeededForNextTier = nextTier
    ? Math.max(0, nextTier.minCluesSolved - solvedBeforeCutoffCount)
    : null;

  return {
    currentTier,
    nextTier,
    cluesNeededForNextTier,
    topTierMaxAiClues,
    isEligibleForAnyTier: currentTier !== null,
  };
}
