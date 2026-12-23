import type { PlayerRunStatus, ScoreBreakdownDTO } from "@/types/api";
import type { GradingStatus, ScoringConfig } from "@/types/question";

export function computeHintMultiplier(
  hintCountOnQuestion: number,
  config: ScoringConfig
): number {
  if (hintCountOnQuestion <= 0) {
    return Math.max(
      config.hintMultiplierFloor,
      Math.min(1, config.hintMultiplierByCount[0] ?? 1.0)
    );
  }

  const idx = Math.min(
    hintCountOnQuestion,
    Math.max(0, config.hintMultiplierByCount.length - 1)
  );
  const configured = config.hintMultiplierByCount[idx] ?? config.hintMultiplierFloor;
  return Math.max(config.hintMultiplierFloor, Math.min(1, configured));
}

/** Share of points kept when a question is solved on this try (1 = first try). */
export function computeAttemptMultiplier(tryNumber: number, config: ScoringConfig): number {
  const steps = config.attemptMultiplierByTry;
  const idx = Math.min(Math.max(1, tryNumber), steps.length) - 1;
  return Math.max(0, Math.min(1, steps[idx] ?? 1));
}

export function computeQuestionPoints(args: {
  maxPoints: number;
  qualityScore: number;
  hintCountOnQuestion: number;
  /** Omit for open_text, where players are encouraged to improve their answer. */
  tryNumber?: number;
  config: ScoringConfig;
}): {
  pointsAwarded: number;
  hintMultiplier: number;
  attemptMultiplier: number;
  clampedQuality: number;
} {
  const clampedQuality = Math.max(0, Math.min(1, args.qualityScore));
  const hintMultiplier = computeHintMultiplier(args.hintCountOnQuestion, args.config);
  const attemptMultiplier =
    args.tryNumber === undefined ? 1 : computeAttemptMultiplier(args.tryNumber, args.config);
  const pointsAwarded = Math.round(
    Math.max(0, args.maxPoints) * clampedQuality * hintMultiplier * attemptMultiplier
  );

  return {
    pointsAwarded,
    hintMultiplier,
    attemptMultiplier,
    clampedQuality,
  };
}

export function computeCompletionBonus(args: {
  solvedBeforeCutoffCount: number;
  totalAssignedBooths: number;
  config: ScoringConfig;
}): number {
  if (args.totalAssignedBooths <= 0) {
    return 0;
  }
  const solvedRatio = Math.min(
    1,
    Math.max(0, args.solvedBeforeCutoffCount / args.totalAssignedBooths)
  );
  if (solvedRatio >= args.config.completionMinSolvedRatio) {
    return args.config.completionBonusPoints;
  }
  return 0;
}

export function computeTimeBonus(args: {
  solvedBeforeCutoffCount: number;
  totalAssignedBooths: number;
  elapsedMs: number;
  allocatedMs: number;
  config: ScoringConfig;
}): number {
  if (
    args.totalAssignedBooths <= 0 ||
    args.allocatedMs <= 0 ||
    args.solvedBeforeCutoffCount <= 0
  ) {
    return 0;
  }

  const solvedRatio = Math.min(
    1,
    Math.max(0, args.solvedBeforeCutoffCount / args.totalAssignedBooths)
  );
  const remainingRatio = Math.max(
    0,
    Math.min(1, 1 - Math.max(0, args.elapsedMs) / args.allocatedMs)
  );

  return Math.round(args.config.maxTimeBonusPoints * solvedRatio * remainingRatio);
}

export interface PlayerScoreInputAssignment {
  assignmentId: string;
  questionId: string;
  isExcludedByRescue: boolean;
}

export interface PlayerScoreInputSubmission {
  assignmentId: string;
  gradingStatus: GradingStatus;
  isCorrect: boolean;
  qualityScore: number;
  pointsAwarded: number;
  adminOverridePoints: number | null;
  beforeCutoff: boolean;
}

export function computePlayerScoreBreakdown(args: {
  player: {
    runStatus: PlayerRunStatus;
    allocatedDurationMs: number;
    runStartedAt: number | null;
    runEndsAt: number | null;
    pausedAt: number | null;
    pausedRemainingMs: number | null;
    totalPausedMs: number;
    finishedAt: number | null;
    seededPoints: number;
    seededSolvedCount: number;
    waitingRoomBonusPoints: number;
  };
  assignments: PlayerScoreInputAssignment[];
  submissions: PlayerScoreInputSubmission[];
  aiHintQuestionIds: Set<string>;
  scoringConfig: ScoringConfig;
  serverNow: number;
}): ScoreBreakdownDTO {
  const { player, assignments, submissions, aiHintQuestionIds, scoringConfig, serverNow } = args;

  const subsByAssignment = new Map<string, PlayerScoreInputSubmission[]>();
  for (const sub of submissions) {
    const existing = subsByAssignment.get(sub.assignmentId);
    if (existing) {
      existing.push(sub);
    } else {
      subsByAssignment.set(sub.assignmentId, [sub]);
    }
  }

  let questionPointsTotal = 0;
  let activeSolvedBeforeCutoff = 0;
  let activeSolvedTotal = 0;

  for (const assignment of assignments) {
    if (assignment.isExcludedByRescue) {
      continue;
    }

    const assignmentSubs = subsByAssignment.get(assignment.assignmentId) ?? [];
    if (assignmentSubs.length === 0) {
      continue;
    }

    let bestPoints = 0;
    let isSolved = false;
    let isSolvedBeforeCutoff = false;

    for (const sub of assignmentSubs) {
      const effectivePoints =
        sub.gradingStatus === "overridden" && sub.adminOverridePoints !== null
          ? Math.max(0, sub.adminOverridePoints)
          : Math.max(0, sub.pointsAwarded);

      if (effectivePoints > bestPoints) {
        bestPoints = effectivePoints;
      }

      const subSolved =
        sub.isCorrect ||
        (sub.gradingStatus === "overridden" &&
          sub.adminOverridePoints !== null &&
          sub.adminOverridePoints > 0) ||
        (sub.gradingStatus === "graded" &&
          sub.qualityScore >= scoringConfig.passQualityThreshold);

      if (subSolved) {
        isSolved = true;
        if (sub.beforeCutoff) {
          isSolvedBeforeCutoff = true;
        }
      }
    }

    questionPointsTotal += bestPoints;
    if (isSolved) {
      activeSolvedTotal += 1;
    }
    if (isSolvedBeforeCutoff) {
      activeSolvedBeforeCutoff += 1;
    }
  }

  const activeAssignmentsCount = assignments.filter((a) => !a.isExcludedByRescue).length;
  const totalAssignedBooths = Math.max(
    assignments.length,
    activeAssignmentsCount + player.seededSolvedCount
  );

  const solvedBeforeCutoffCount = activeSolvedBeforeCutoff + player.seededSolvedCount;
  const solvedTotalCount = activeSolvedTotal + player.seededSolvedCount;

  const allocatedMs =
    player.runStartedAt !== null && player.runEndsAt !== null
      ? Math.max(0, player.runEndsAt - player.runStartedAt - player.totalPausedMs)
      : Math.max(0, player.allocatedDurationMs);

  let elapsedMs = 0;
  if (player.runStartedAt !== null) {
    if (player.runStatus === "paused" && player.pausedAt !== null) {
      elapsedMs = Math.max(
        0,
        player.pausedAt - player.runStartedAt - player.totalPausedMs
      );
    } else {
      const endPoint =
        player.finishedAt ??
        (player.runEndsAt !== null ? Math.min(serverNow, player.runEndsAt) : serverNow);
      elapsedMs = Math.max(
        0,
        endPoint - player.runStartedAt - player.totalPausedMs
      );
    }
    if (allocatedMs > 0) {
      elapsedMs = Math.min(allocatedMs, elapsedMs);
    }
  }

  const completionBonus = computeCompletionBonus({
    solvedBeforeCutoffCount,
    totalAssignedBooths,
    config: scoringConfig,
  });

  const timeBonus =
    player.runStartedAt === null
      ? 0
      : computeTimeBonus({
          solvedBeforeCutoffCount,
          totalAssignedBooths,
          elapsedMs,
          allocatedMs,
          config: scoringConfig,
        });

  const seededPoints = Math.max(0, player.seededPoints);
  const waitingRoomBonusPoints = Math.max(0, player.waitingRoomBonusPoints);
  const totalPoints =
    questionPointsTotal +
    completionBonus +
    timeBonus +
    seededPoints +
    waitingRoomBonusPoints;

  return {
    questionPointsTotal,
    completionBonus,
    timeBonus,
    seededPoints,
    waitingRoomBonusPoints,
    totalPoints,
    solvedBeforeCutoffCount,
    solvedTotalCount,
    totalAssignedBooths,
    aiAssistedCluesCount: aiHintQuestionIds.size,
    elapsedMs,
    allocatedMs,
  };
}
