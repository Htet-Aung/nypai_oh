export function normalizeShortText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesShortText(args: {
  answer: string;
  acceptedAnswers: readonly string[];
  matchMode: "exact_normalized" | "contains_keyword";
}): boolean {
  const normalizedAnswer = normalizeShortText(args.answer);
  if (!normalizedAnswer) {
    return false;
  }

  for (const rawCandidate of args.acceptedAnswers) {
    const normalizedCandidate = normalizeShortText(rawCandidate);
    if (!normalizedCandidate) {
      continue;
    }

    if (args.matchMode === "exact_normalized") {
      if (normalizedAnswer === normalizedCandidate) {
        return true;
      }
    } else if (normalizedAnswer.includes(normalizedCandidate)) {
      return true;
    }
  }

  return false;
}
