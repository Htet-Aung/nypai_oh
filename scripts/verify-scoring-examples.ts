import assert from "node:assert/strict";
import { SEED_TIERS } from "@/db/seed";
import {
  computeCompletionBonus,
  computeHintMultiplier,
  computePlayerScoreBreakdown,
  computeQuestionPoints,
  computeTimeBonus,
} from "@/lib/game/scoring-engine";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import { DEFAULT_SCORING_CONFIG } from "@/types/question";

interface CheckCase {
  name: string;
  run: () => void;
}

const MINUTE_MS = 60 * 1000;

const checks: CheckCase[] = [
  {
    name: "Locked DEFAULT_SCORING_CONFIG",
    run: () => {
      assert.deepEqual(DEFAULT_SCORING_CONFIG.hintMultiplierByCount, [1.0, 0.85]);
      assert.equal(DEFAULT_SCORING_CONFIG.hintMultiplierFloor, 0.7);
      assert.deepEqual(DEFAULT_SCORING_CONFIG.attemptMultiplierByTry, [1.0, 0.75, 0.5, 0.25]);
      assert.equal(DEFAULT_SCORING_CONFIG.completionBonusPoints, 100);
      assert.equal(DEFAULT_SCORING_CONFIG.completionMinSolvedRatio, 1.0);
      assert.equal(DEFAULT_SCORING_CONFIG.maxTimeBonusPoints, 100);
      assert.equal(DEFAULT_SCORING_CONFIG.passQualityThreshold, 0.4);
      assert.equal(DEFAULT_SCORING_CONFIG.pointsPerRescueSolvedDefault, 85);
    },
  },
  {
    name: "Points kept per try",
    run: () => {
      const points = (tryNumber: number | undefined, hintCountOnQuestion: number) =>
        computeQuestionPoints({
          maxPoints: 100,
          qualityScore: 1,
          hintCountOnQuestion,
          tryNumber,
          config: DEFAULT_SCORING_CONFIG,
        }).pointsAwarded;
      assert.deepEqual([1, 2, 3, 4, 9].map((t) => points(t, 0)), [100, 75, 50, 25, 25]);
      assert.equal(points(2, 1), 64);
      assert.equal(points(undefined, 0), 100);
    },
  },
  {
    name: "Locked SEED_TIERS",
    run: () => {
      assert.equal(SEED_TIERS.length, 4);
      const expected = [
        {
          id: "tier_1_gold",
          priority: 100,
          minPoints: 500,
          minCluesSolved: 5,
          maxAiAssistedClues: 3,
        },
        {
          id: "tier_2_silver_full",
          priority: 90,
          minPoints: 400,
          minCluesSolved: 4,
          maxAiAssistedClues: 99,
        },
        {
          id: "tier_2_silver_standard",
          priority: 80,
          minPoints: 300,
          minCluesSolved: 3,
          maxAiAssistedClues: 3,
        },
        {
          id: "tier_3_bronze",
          priority: 70,
          minPoints: 150,
          minCluesSolved: 2,
          maxAiAssistedClues: 99,
        },
      ];

      for (let i = 0; i < expected.length; i += 1) {
        const actual = SEED_TIERS[i];
        const target = expected[i];
        assert.equal(actual.isActive, true);
        assert.equal(actual.id, target.id);
        assert.equal(actual.priority, target.priority);
        assert.equal(actual.minPoints, target.minPoints);
        assert.equal(actual.minCluesSolved, target.minCluesSolved);
        assert.equal(actual.maxAiAssistedClues, target.maxAiAssistedClues);
      }
    },
  },
  {
    name: "Hint multiplier and floor clamp",
    run: () => {
      assert.equal(computeHintMultiplier(0, DEFAULT_SCORING_CONFIG), 1.0);
      assert.equal(computeHintMultiplier(1, DEFAULT_SCORING_CONFIG), 0.85);
      assert.equal(computeHintMultiplier(3, DEFAULT_SCORING_CONFIG), 0.85);
      assert.equal(
        computeHintMultiplier(1, {
          ...DEFAULT_SCORING_CONFIG,
          hintMultiplierByCount: [1.0, 0.5],
        }),
        0.7
      );
    },
  },
  {
    name: "Single-question worked examples",
    run: () => {
      const offTopic = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.0,
        hintCountOnQuestion: 0,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(offTopic.pointsAwarded, 0);
      assert.ok(offTopic.clampedQuality < DEFAULT_SCORING_CONFIG.passQualityThreshold);

      const genericNoHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.45,
        hintCountOnQuestion: 0,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(genericNoHint.pointsAwarded, 45);
      assert.equal(genericNoHint.hintMultiplier, 1.0);

      const specificNoHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.8,
        hintCountOnQuestion: 0,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(specificNoHint.pointsAwarded, 80);
      assert.equal(specificNoHint.hintMultiplier, 1.0);

      const inDepthNoHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.95,
        hintCountOnQuestion: 0,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(inDepthNoHint.pointsAwarded, 95);
      assert.equal(inDepthNoHint.hintMultiplier, 1.0);

      const perfectNoHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 1.0,
        hintCountOnQuestion: 0,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(perfectNoHint.pointsAwarded, 100);

      const genericWithHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.45,
        hintCountOnQuestion: 1,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(genericWithHint.pointsAwarded, 38);
      assert.equal(genericWithHint.hintMultiplier, 0.85);

      const inDepthWithHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 0.9,
        hintCountOnQuestion: 1,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(inDepthWithHint.pointsAwarded, 77);
      assert.equal(inDepthWithHint.hintMultiplier, 0.85);

      const exactWithHint = computeQuestionPoints({
        maxPoints: 100,
        qualityScore: 1.0,
        hintCountOnQuestion: 1,
        config: DEFAULT_SCORING_CONFIG,
      });
      assert.equal(exactWithHint.pointsAwarded, 85);
      assert.equal(exactWithHint.hintMultiplier, 0.85);
    },
  },
  {
    name: "Completion bonus",
    run: () => {
      assert.equal(
        computeCompletionBonus({
          solvedBeforeCutoffCount: 6,
          totalAssignedBooths: 6,
          config: DEFAULT_SCORING_CONFIG,
        }),
        100
      );
      assert.equal(
        computeCompletionBonus({
          solvedBeforeCutoffCount: 5,
          totalAssignedBooths: 6,
          config: DEFAULT_SCORING_CONFIG,
        }),
        0
      );
    },
  },
  {
    name: "Staggered-start-fair time bonus",
    run: () => {
      assert.equal(
        computeTimeBonus({
          solvedBeforeCutoffCount: 6,
          totalAssignedBooths: 6,
          elapsedMs: 12 * MINUTE_MS,
          allocatedMs: 20 * MINUTE_MS,
          config: DEFAULT_SCORING_CONFIG,
        }),
        40
      );
      assert.equal(
        computeTimeBonus({
          solvedBeforeCutoffCount: 6,
          totalAssignedBooths: 6,
          elapsedMs: 9 * MINUTE_MS,
          allocatedMs: 15 * MINUTE_MS,
          config: DEFAULT_SCORING_CONFIG,
        }),
        40
      );
      assert.equal(
        computeTimeBonus({
          solvedBeforeCutoffCount: 1,
          totalAssignedBooths: 6,
          elapsedMs: 0,
          allocatedMs: 20 * MINUTE_MS,
          config: DEFAULT_SCORING_CONFIG,
        }),
        17
      );
      assert.equal(
        computeCompletionBonus({
          solvedBeforeCutoffCount: 1,
          totalAssignedBooths: 6,
          config: DEFAULT_SCORING_CONFIG,
        }),
        0
      );
    },
  },
  {
    name: "Seeded #1042 (Alex Tan) full run",
    run: () => {
      const startAt = 1_700_000_000_000;
      const allocatedMs = 20 * MINUTE_MS;
      const elapsedMs = 12 * MINUTE_MS;
      const scores = [94, 77, 100, 85, 100, 100];
      const questionIds = [
        "q_c43_a",
        "q_c54_a",
        "q_c35_a",
        "q_c85_a",
        "q_wall_a",
        "q_gallery_a",
      ];

      const assignments = questionIds.map((questionId, idx) => ({
        assignmentId: `asg_1042_${idx}`,
        questionId,
        isExcludedByRescue: false,
      }));

      const submissions = scores.map((pointsAwarded, idx) => ({
        assignmentId: `asg_1042_${idx}`,
        gradingStatus: "graded" as const,
        isCorrect: true,
        qualityScore: pointsAwarded / 100,
        pointsAwarded,
        adminOverridePoints: null,
        beforeCutoff: true,
      }));

      const breakdown = computePlayerScoreBreakdown({
        player: {
          runStatus: "ended",
          allocatedDurationMs: allocatedMs,
          runStartedAt: startAt,
          runEndsAt: startAt + allocatedMs,
          pausedAt: null,
          pausedRemainingMs: null,
          totalPausedMs: 0,
          finishedAt: startAt + elapsedMs,
          seededPoints: 0,
          seededSolvedCount: 0,
          waitingRoomBonusPoints: 0,
        },
        assignments,
        submissions,
        aiHintQuestionIds: new Set(["q_c54_a", "q_c85_a"]),
        scoringConfig: DEFAULT_SCORING_CONFIG,
        serverNow: startAt + elapsedMs,
      });

      assert.equal(breakdown.questionPointsTotal, 556);
      assert.equal(breakdown.completionBonus, 100);
      assert.equal(breakdown.timeBonus, 40);
      assert.equal(breakdown.seededPoints, 0);
      assert.equal(breakdown.waitingRoomBonusPoints, 0);
      assert.equal(breakdown.totalPoints, 696);
      assert.equal(breakdown.solvedBeforeCutoffCount, 6);
      assert.equal(breakdown.aiAssistedCluesCount, 2);

      const tierEvaluation = evaluatePlayerTier({
        totalPoints: breakdown.totalPoints,
        solvedBeforeCutoffCount: breakdown.solvedBeforeCutoffCount,
        aiAssistedCluesCount: breakdown.aiAssistedCluesCount,
        tiers: SEED_TIERS,
      });
      assert.equal(tierEvaluation.currentTier?.id, "tier_1_gold");
    },
  },
  {
    name: "Admin rescue run",
    run: () => {
      const startAt = 1_700_000_000_000;
      const allocatedMs = 14 * MINUTE_MS;
      const elapsedMs = 10 * MINUTE_MS;

      const assignments = [
        { assignmentId: "asg_r_0", questionId: "q_c43_a", isExcludedByRescue: true },
        { assignmentId: "asg_r_1", questionId: "q_c54_a", isExcludedByRescue: true },
        { assignmentId: "asg_r_2", questionId: "q_c35_a", isExcludedByRescue: true },
        { assignmentId: "asg_r_3", questionId: "q_c85_a", isExcludedByRescue: false },
        { assignmentId: "asg_r_4", questionId: "q_wall_a", isExcludedByRescue: false },
        { assignmentId: "asg_r_5", questionId: "q_gallery_a", isExcludedByRescue: false },
      ];

      const submissions = ["asg_r_3", "asg_r_4", "asg_r_5"].map((assignmentId) => ({
        assignmentId,
        gradingStatus: "graded" as const,
        isCorrect: true,
        qualityScore: 0.9,
        pointsAwarded: 90,
        adminOverridePoints: null,
        beforeCutoff: true,
      }));

      const breakdown = computePlayerScoreBreakdown({
        player: {
          runStatus: "ended",
          allocatedDurationMs: allocatedMs,
          runStartedAt: startAt,
          runEndsAt: startAt + allocatedMs,
          pausedAt: null,
          pausedRemainingMs: null,
          totalPausedMs: 0,
          finishedAt: startAt + elapsedMs,
          seededPoints: 255,
          seededSolvedCount: 3,
          waitingRoomBonusPoints: 0,
        },
        assignments,
        submissions,
        aiHintQuestionIds: new Set(),
        scoringConfig: DEFAULT_SCORING_CONFIG,
        serverNow: startAt + elapsedMs,
      });

      assert.equal(breakdown.totalAssignedBooths, 6);
      assert.equal(breakdown.solvedBeforeCutoffCount, 6);
      assert.equal(breakdown.questionPointsTotal, 270);
      assert.equal(breakdown.seededPoints, 255);
      assert.equal(breakdown.completionBonus, 100);
      assert.equal(breakdown.timeBonus, 29);
      assert.equal(breakdown.totalPoints, 654);

      const tierEvaluation = evaluatePlayerTier({
        totalPoints: breakdown.totalPoints,
        solvedBeforeCutoffCount: breakdown.solvedBeforeCutoffCount,
        aiAssistedCluesCount: breakdown.aiAssistedCluesCount,
        tiers: SEED_TIERS,
      });
      assert.equal(tierEvaluation.currentTier?.id, "tier_1_gold");
    },
  },
  {
    name: "Tier boundary checks",
    run: () => {
      const genericOnly = evaluatePlayerTier({
        totalPoints: 403,
        solvedBeforeCutoffCount: 6,
        aiAssistedCluesCount: 0,
        tiers: SEED_TIERS,
      });
      assert.equal(genericOnly.currentTier?.id, "tier_2_silver_full");

      const heavyAi = evaluatePlayerTier({
        totalPoints: 550,
        solvedBeforeCutoffCount: 6,
        aiAssistedCluesCount: 4,
        tiers: SEED_TIERS,
      });
      assert.equal(heavyAi.currentTier?.id, "tier_2_silver_full");

      const standardSilver = evaluatePlayerTier({
        totalPoints: 320,
        solvedBeforeCutoffCount: 3,
        aiAssistedCluesCount: 2,
        tiers: SEED_TIERS,
      });
      assert.equal(standardSilver.currentTier?.id, "tier_2_silver_standard");

      const bronzeStarter = evaluatePlayerTier({
        totalPoints: 180,
        solvedBeforeCutoffCount: 2,
        aiAssistedCluesCount: 5,
        tiers: SEED_TIERS,
      });
      assert.equal(bronzeStarter.currentTier?.id, "tier_3_bronze");

      const belowThreshold = evaluatePlayerTier({
        totalPoints: 100,
        solvedBeforeCutoffCount: 1,
        aiAssistedCluesCount: 0,
        tiers: SEED_TIERS,
      });
      assert.equal(belowThreshold.currentTier, null);
    },
  },
];

let failedCount = 0;

for (const check of checks) {
  try {
    check.run();
    console.log(`PASS: ${check.name}`);
  } catch (err) {
    failedCount += 1;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`FAIL: ${check.name} (${message})`);
  }
}

if (failedCount > 0) {
  process.exit(1);
}
process.exit(0);
