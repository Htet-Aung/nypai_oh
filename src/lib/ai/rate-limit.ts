export const MAX_HINTS_PER_QUESTION = 5;
export const MAX_HINTS_PER_PLAYER = 20;
export const HINT_COOLDOWN_MS = 4_000;

export function checkHintCooldown(
  lastMessageAt: number | null,
  now: number
): { allowed: boolean; retryAfterMs: number } {
  if (lastMessageAt === null) {
    return { allowed: true, retryAfterMs: 0 };
  }
  const elapsed = now - lastMessageAt;
  if (elapsed >= HINT_COOLDOWN_MS) {
    return { allowed: true, retryAfterMs: 0 };
  }
  return {
    allowed: false,
    retryAfterMs: Math.max(1, HINT_COOLDOWN_MS - elapsed),
  };
}

export function computeRemainingHints(
  questionUsedCount: number,
  playerUsedCount: number
): {
  remainingMessagesOnQuestion: number;
  remainingMessagesForPlayer: number;
} {
  return {
    remainingMessagesOnQuestion: Math.max(
      0,
      MAX_HINTS_PER_QUESTION - Math.max(0, questionUsedCount)
    ),
    remainingMessagesForPlayer: Math.max(
      0,
      MAX_HINTS_PER_PLAYER - Math.max(0, playerUsedCount)
    ),
  };
}
