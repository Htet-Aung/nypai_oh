import {
  dragOrderPublicConfigSchema,
  dragOrderSecretConfigSchema,
  dragOrderSubmissionPayloadSchema,
  type DragOrderPublicConfig,
  type DragOrderSecretConfig,
  type ServerQuestionEvaluator,
} from "@/types/question";

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

export const evaluateDragOrder: ServerQuestionEvaluator<
  DragOrderPublicConfig,
  DragOrderSecretConfig
> = async ({ ctx, publicConfig, secretConfig, submissionPayload }) => {
  const parsedPayload = dragOrderSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Invalid ordering payload"
    );
  }

  const parsedPublic = dragOrderPublicConfigSchema.safeParse(publicConfig);
  const parsedSecret = dragOrderSecretConfigSchema.safeParse(secretConfig);
  if (!parsedPublic.success || !parsedSecret.success) {
    throw new Error(`Invalid drag_order config for question ${ctx.questionId}`);
  }

  const expectedOrder = parsedSecret.data.correctOrder;
  const submittedOrder = parsedPayload.data.orderedIds;
  const expectedSet = new Set(expectedOrder);

  if (
    submittedOrder.length !== expectedOrder.length ||
    new Set(submittedOrder).size !== expectedOrder.length ||
    submittedOrder.some((id) => !expectedSet.has(id))
  ) {
    throw createValidationError(
      "Please include every sequence item exactly once in your order"
    );
  }

  let correctPositions = 0;
  for (let i = 0; i < expectedOrder.length; i++) {
    if (submittedOrder[i] === expectedOrder[i]) {
      correctPositions += 1;
    }
  }

  const totalItems = expectedOrder.length;
  const allCorrect = totalItems > 0 && correctPositions === totalItems;

  if (allCorrect) {
    return {
      isCorrect: true,
      gradingStatus: "graded",
      qualityScore: 1,
      flagStatus: "none",
      triggerCooldown: false,
      explainableFeedback: {
        summary: "Exact sequence! Every step is in the right order.",
        qualityScore: 1,
        maxPoints: ctx.maxPoints,
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-drag-order",
        confidence: "high",
      },
    };
  }

  if (parsedSecret.data.allowPartialCredit && totalItems > 0) {
    const ratio = Number((correctPositions / totalItems).toFixed(4));
    const isCorrect = ratio >= ctx.passQualityThreshold;
    return {
      isCorrect,
      gradingStatus: "graded",
      qualityScore: ratio,
      flagStatus: "none",
      triggerCooldown: !isCorrect,
      explainableFeedback: {
        summary: `${correctPositions} of ${totalItems} steps are in the right position.`,
        qualityScore: ratio,
        maxPoints: ctx.maxPoints,
        improvementTip: "Check the booth sequence diagram to refine the order.",
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-drag-order",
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
      summary: `${correctPositions} of ${totalItems} steps are in the right position. All steps must be in exact order.`,
      qualityScore: 0,
      maxPoints: ctx.maxPoints,
      improvementTip: "Re-check the sequence at the booth and try again.",
    },
    gradingAudit: {
      model: "deterministic",
      promptVersion: "v2-drag-order",
      confidence: "high",
    },
  };
};
