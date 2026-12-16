import type { RewardTierDTO, TierEvaluationResult } from "@/types/api";

export interface EvaluateTierInput {
  totalPoints: number;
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
  totalPoints,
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
        totalPoints >= tier.minPoints &&
        solvedBeforeCutoffCount >= tier.minCluesSolved &&
        aiAssistedCluesCount <= tier.maxAiAssistedClues
    ) ?? null;

  // Find the closest higher-priority tier whose AI cap the player still satisfies.
  const betterEligibleTiers = activeTiers.filter((tier) => {
    const isHigherPriority = currentTier ? tier.priority > currentTier.priority : true;
    const needsProgress =
      tier.minPoints > totalPoints || tier.minCluesSolved > solvedBeforeCutoffCount;
    return (
      isHigherPriority &&
      needsProgress &&
      aiAssistedCluesCount <= tier.maxAiAssistedClues
    );
  });

  // Pick the immediate next tier above currentTier (lowest priority among better tiers)
  betterEligibleTiers.sort((a, b) => a.priority - b.priority);
  const nextTier = betterEligibleTiers[0] ?? null;

  const pointsNeededForNextTier = nextTier
    ? Math.max(0, nextTier.minPoints - totalPoints)
    : null;

  const cluesNeededForNextTier = nextTier
    ? Math.max(0, nextTier.minCluesSolved - solvedBeforeCutoffCount)
    : null;

  return {
    currentTier,
    nextTier,
    pointsNeededForNextTier,
    cluesNeededForNextTier,
    topTierMaxAiClues,
    isEligibleForAnyTier: currentTier !== null,
  };
}
