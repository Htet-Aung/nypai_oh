import type { PublicAssignmentSummaryDTO } from "@/types/api";

export function getQuestionTypeLabel(type: string): string {
  switch (type) {
    case "open_text":
      return "Write it";
    case "short_text":
      return "Secret word";
    case "mcq":
      return "Pick one";
    case "drag_match":
      return "Match up";
    case "drag_order":
      return "Put in order";
    default:
      return "Challenge";
  }
}

export type BoothStatus = "solved" | "pending" | "flagged" | "excluded" | "retry" | "failed" | "open";

export function getBoothStatus(a: PublicAssignmentSummaryDTO): BoothStatus {
  if (a.isExcludedByRescue) return "excluded";
  if (a.isSolved) return "solved";
  if (a.gradingStatus === "pending_review") return "pending";
  if (a.flagStatus === "player_flagged" || a.flagStatus === "ai_low_confidence") return "flagged";
  if (a.attemptsLeft === 0) return "failed";
  if (a.attemptCount > 0) return "retry";
  return "open";
}

/** Still something for the player to do here (not cleared, credited, out of tries or with staff). */
export function isBoothPlayable(a: PublicAssignmentSummaryDTO): boolean {
  return !a.isSolved && !a.isExcludedByRescue && a.attemptsLeft !== 0 && a.gradingStatus !== "pending_review";
}
