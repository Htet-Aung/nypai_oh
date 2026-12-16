function hashSeedString(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deterministicShuffle<T>(
  items: readonly T[],
  seedString: string
): T[] {
  const result = [...items];
  if (result.length <= 1) {
    return result;
  }

  const rand = createMulberry32(hashSeedString(seedString));
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export interface DealableBoothInput {
  id: string;
  sortOrder: number;
  isActive: boolean;
}

export interface DealableQuestionInput {
  id: string;
  boothId: string;
  isActive: boolean;
}

export interface DealtBoothAssignment {
  boothId: string;
  questionId: string;
  displayOrder: number;
  isExcludedByRescue: boolean;
}

/**
 * Selects 1 active question variant per active booth using balanced lowest-count
 * round-robin distribution (with deterministic tie-breaking), then shuffles the
 * booth visit order deterministically per player.
 */
export function dealBoothAssignments(args: {
  booths: readonly DealableBoothInput[];
  questions: readonly DealableQuestionInput[];
  existingAssignmentCountsByQuestionId: Map<string, number> | Record<string, number>;
  seedKey: string;
  excludedBoothIds?: readonly string[];
}): DealtBoothAssignment[] {
  const excludedSet = new Set(args.excludedBoothIds ?? []);

  const countMap = new Map<string, number>();
  if (args.existingAssignmentCountsByQuestionId instanceof Map) {
    for (const [k, v] of args.existingAssignmentCountsByQuestionId.entries()) {
      countMap.set(k, v);
    }
  } else {
    for (const [k, v] of Object.entries(args.existingAssignmentCountsByQuestionId)) {
      countMap.set(k, v);
    }
  }

  const activeQuestionsByBooth = new Map<string, DealableQuestionInput[]>();
  for (const question of args.questions) {
    if (!question.isActive) continue;
    const list = activeQuestionsByBooth.get(question.boothId);
    if (list) {
      list.push(question);
    } else {
      activeQuestionsByBooth.set(question.boothId, [question]);
    }
  }

  const sortedActiveBooths = args.booths
    .filter((b) => b.isActive)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  const selected: Array<{
    boothId: string;
    questionId: string;
    isExcludedByRescue: boolean;
  }> = [];

  for (const booth of sortedActiveBooths) {
    const candidates = activeQuestionsByBooth.get(booth.id);
    if (!candidates || candidates.length === 0) {
      continue;
    }

    const sortedCandidates = candidates.slice().sort((a, b) => a.id.localeCompare(b.id));

    let minCount = Infinity;
    for (const candidate of sortedCandidates) {
      const count = countMap.get(candidate.id) ?? 0;
      if (count < minCount) {
        minCount = count;
      }
    }

    const tiedCandidates = sortedCandidates.filter(
      (c) => (countMap.get(c.id) ?? 0) === minCount
    );
    const chosen = deterministicShuffle(
      tiedCandidates,
      `${args.seedKey}:${booth.id}`
    )[0];

    countMap.set(chosen.id, (countMap.get(chosen.id) ?? 0) + 1);

    selected.push({
      boothId: booth.id,
      questionId: chosen.id,
      isExcludedByRescue: excludedSet.has(booth.id),
    });
  }

  const activeSelections = deterministicShuffle(
    selected.filter((item) => !item.isExcludedByRescue),
    `${args.seedKey}:order`
  );
  const excludedSelections = selected.filter((item) => item.isExcludedByRescue);

  return [...activeSelections, ...excludedSelections].map((item, idx) => ({
    boothId: item.boothId,
    questionId: item.questionId,
    displayOrder: idx + 1,
    isExcludedByRescue: item.isExcludedByRescue,
  }));
}
