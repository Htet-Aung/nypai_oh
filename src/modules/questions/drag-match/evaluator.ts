import {
  dragMatchPublicConfigSchema,
  dragMatchSecretConfigSchema,
  dragMatchSubmissionPayloadSchema,
  type DragMatchPublicConfig,
  type DragMatchSecretConfig,
  type ServerQuestionEvaluator,
} from "@/types/question";

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

export const evaluateDragMatch: ServerQuestionEvaluator<
  DragMatchPublicConfig,
  DragMatchSecretConfig
> = async ({ ctx, publicConfig, secretConfig, submissionPayload }) => {
  const parsedPayload = dragMatchSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Invalid pair matching payload"
    );
  }

  const parsedPublic = dragMatchPublicConfigSchema.safeParse(publicConfig);
  const parsedSecret = dragMatchSecretConfigSchema.safeParse(secretConfig);
  if (!parsedPublic.success || !parsedSecret.success) {
    throw new Error(`Invalid drag_match config for question ${ctx.questionId}`);
  }

  const leftIds = new Set(parsedPublic.data.leftItems.map((item) => item.id));
  const rightIds = new Set(parsedPublic.data.rightItems.map((item) => item.id));
  const submittedEntries = Object.entries(parsedPayload.data.pairs);

  if (submittedEntries.length === 0) {
    throw createValidationError("Please match the pairs before submitting");
  }

  for (const [leftId, rightId] of submittedEntries) {
    if (!leftIds.has(leftId) || !rightIds.has(rightId)) {
      throw createValidationError("Submitted pairs contain unrecognized item IDs");
    }
  }

  const expectedEntries = Object.entries(parsedSecret.data.correctPairs);
  const totalPairs = expectedEntries.length;
  let matchedCount = 0;

  for (const [leftId, expectedRightId] of expectedEntries) {
    if (parsedPayload.data.pairs[leftId] === expectedRightId) {
      matchedCount += 1;
    }
  }

  const allCorrect =
    totalPairs > 0 &&
    matchedCount === totalPairs &&
    submittedEntries.length === totalPairs;

  if (allCorrect) {
    return {
      isCorrect: true,
      gradingStatus: "graded",
      qualityScore: 1,
      flagStatus: "none",
      triggerCooldown: false,
      explainableFeedback: {
        summary: `All ${totalPairs} pairs matched accurately!`,
        qualityScore: 1,
        maxPoints: ctx.maxPoints,
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-drag-match",
        confidence: "high",
      },
    };
  }

  if (parsedSecret.data.allowPartialCredit && totalPairs > 0) {
    const ratio = Number((matchedCount / totalPairs).toFixed(4));
    const isCorrect = ratio >= ctx.passQualityThreshold;
    return {
      isCorrect,
      gradingStatus: "graded",
      qualityScore: ratio,
      flagStatus: "none",
      triggerCooldown: !isCorrect,
      explainableFeedback: {
        summary: `Matched ${matchedCount} of ${totalPairs} pairs correctly.`,
        qualityScore: ratio,
        maxPoints: ctx.maxPoints,
        improvementTip: "Check the remaining pairs at the booth if you want full points.",
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-drag-match",
        confidence: "high",
      },
    };
  }

  return {
    isCorrect: false,
    gradingStatus: "graded",
    qualityScore: 0,
    flagStatus: "none",
    triggerCooldown: true,
    explainableFeedback: {
      summary: `Matched ${matchedCount} of ${totalPairs} pairs. All pairs must match to earn points.`,
      qualityScore: 0,
      maxPoints: ctx.maxPoints,
      improvementTip: "Review the booth board and adjust your pairs before retrying.",
    },
    gradingAudit: {
      model: "deterministic",
      promptVersion: "v2-drag-match",
      confidence: "high",
    },
  };
};
