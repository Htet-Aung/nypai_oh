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

export const DEFAULT_BOOTHS_PER_PLAYER = 6;

export interface DealableBoothInput {
  id: string;
  courseCode?: string;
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

function getBoothDomainSlot(booth: DealableBoothInput): string {
  switch ((booth.courseCode ?? "").toUpperCase()) {
    case "C43":
    case "CITI-AI":
      return "ai";
    case "C54":
    case "CITI-SEC":
      return "cyber";
    case "C35":
    case "CITI-FIN":
      return "fintech";
    case "C85":
    case "CITI-SW":
      return "computing";
    case "WALL":
    case "ADVISOR":
      return "discovery";
    case "STARTUP":
    case "GALLERY":
      return "launch";
    default:
      return `custom:${booth.id}`;
  }
}

function pickBalancedBooth(
  candidates: readonly DealableBoothInput[],
  boothUsageCounts: Map<string, number>,
  seedKey: string
): DealableBoothInput {
  const sorted = candidates.slice().sort((a, b) => a.id.localeCompare(b.id));
  let minCount = Infinity;
  for (const c of sorted) {
    const count = boothUsageCounts.get(c.id) ?? 0;
    if (count < minCount) minCount = count;
  }
  const tied = sorted.filter((c) => (boothUsageCounts.get(c.id) ?? 0) === minCount);
  return deterministicShuffle(tied, seedKey)[0];
}

/**
 * Selects up to maxBooths active booths per player (default 6) using balanced
 * lowest-count random draws across domain slots so every player sees diverse
 * booths (and all 6 unique 3D forest animals when available), then picks 1
 * balanced question variant per chosen booth and shuffles display order.
 */
export function dealBoothAssignments(args: {
  booths: readonly DealableBoothInput[];
  questions: readonly DealableQuestionInput[];
  existingAssignmentCountsByQuestionId: Map<string, number> | Record<string, number>;
  seedKey: string;
  excludedBoothIds?: readonly string[];
  maxBooths?: number;
}): DealtBoothAssignment[] {
  const excludedSet = new Set(args.excludedBoothIds ?? []);
  const maxBooths = Math.max(1, args.maxBooths ?? DEFAULT_BOOTHS_PER_PLAYER);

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

  const eligibleBooths = args.booths
    .filter((b) => {
      if (!b.isActive) return false;
      const candidates = activeQuestionsByBooth.get(b.id);
      return Boolean(candidates && candidates.length > 0);
    })
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  const boothUsageCounts = new Map<string, number>();
  for (const booth of eligibleBooths) {
    const boothQuestions = activeQuestionsByBooth.get(booth.id) ?? [];
    let total = 0;
    for (const q of boothQuestions) {
      total += countMap.get(q.id) ?? 0;
    }
    boothUsageCounts.set(booth.id, total);
  }

  const excludedBooths = eligibleBooths
    .filter((b) => excludedSet.has(b.id))
    .slice(0, maxBooths);
  const availableBooths = eligibleBooths.filter((b) => !excludedSet.has(b.id));
  const remainingSlots = Math.max(0, maxBooths - excludedBooths.length);

  const slotGroups = new Map<string, DealableBoothInput[]>();
  for (const booth of availableBooths) {
    const slotKey = getBoothDomainSlot(booth);
    const list = slotGroups.get(slotKey);
    if (list) {
      list.push(booth);
    } else {
      slotGroups.set(slotKey, [booth]);
    }
  }

  const usedSlots = new Set(excludedBooths.map(getBoothDomainSlot));
  const allSlotKeys = Array.from(slotGroups.keys()).sort((a, b) => a.localeCompare(b));
  const freshSlotKeys = deterministicShuffle(
    allSlotKeys.filter((k) => !usedSlots.has(k)),
    `${args.seedKey}:slots:fresh`
  );
  const reusedSlotKeys = deterministicShuffle(
    allSlotKeys.filter((k) => usedSlots.has(k)),
    `${args.seedKey}:slots:reused`
  );
  const orderedSlotKeys = [...freshSlotKeys, ...reusedSlotKeys];

  const pickedBooths: DealableBoothInput[] = [];
  const pickedIds = new Set<string>();

  for (const slotKey of orderedSlotKeys) {
    if (pickedBooths.length >= remainingSlots) break;
    const candidates = (slotGroups.get(slotKey) ?? []).filter((b) => !pickedIds.has(b.id));
    if (candidates.length === 0) continue;
    const chosen = pickBalancedBooth(
      candidates,
      boothUsageCounts,
      `${args.seedKey}:slot:${slotKey}`
    );
    pickedBooths.push(chosen);
    pickedIds.add(chosen.id);
    boothUsageCounts.set(chosen.id, (boothUsageCounts.get(chosen.id) ?? 0) + 1);
  }

  while (pickedBooths.length < remainingSlots) {
    const remainingCandidates = availableBooths.filter((b) => !pickedIds.has(b.id));
    if (remainingCandidates.length === 0) break;
    const chosen = pickBalancedBooth(
      remainingCandidates,
      boothUsageCounts,
      `${args.seedKey}:fallback:${pickedBooths.length}`
    );
    pickedBooths.push(chosen);
    pickedIds.add(chosen.id);
    boothUsageCounts.set(chosen.id, (boothUsageCounts.get(chosen.id) ?? 0) + 1);
  }

  const assignVariant = (booth: DealableBoothInput, isExcludedByRescue: boolean) => {
    const candidates = (activeQuestionsByBooth.get(booth.id) ?? [])
      .slice()
      .sort((a, b) => a.id.localeCompare(b.id));
    let minCount = Infinity;
    for (const candidate of candidates) {
      const count = countMap.get(candidate.id) ?? 0;
      if (count < minCount) {
        minCount = count;
      }
    }
    const tiedCandidates = candidates.filter(
      (c) => (countMap.get(c.id) ?? 0) === minCount
    );
    const chosen = deterministicShuffle(
      tiedCandidates,
      `${args.seedKey}:${booth.id}`
    )[0];

    countMap.set(chosen.id, (countMap.get(chosen.id) ?? 0) + 1);

    return {
      boothId: booth.id,
      questionId: chosen.id,
      isExcludedByRescue,
    };
  };

  const activeSelections = deterministicShuffle(
    pickedBooths.map((booth) => assignVariant(booth, false)),
    `${args.seedKey}:order`
  );
  const excludedSelections = excludedBooths.map((booth) => assignVariant(booth, true));

  return [...activeSelections, ...excludedSelections].map((item, idx) => ({
    boothId: item.boothId,
    questionId: item.questionId,
    displayOrder: idx + 1,
    isExcludedByRescue: item.isExcludedByRescue,
  }));
}
