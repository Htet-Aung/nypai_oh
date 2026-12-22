import {
  mcqPublicConfigSchema,
  mcqSecretConfigSchema,
  mcqSubmissionPayloadSchema,
  type McqPublicConfig,
  type McqSecretConfig,
  type ServerQuestionEvaluator,
} from "@/types/question";

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

export const evaluateMcq: ServerQuestionEvaluator<
  McqPublicConfig,
  McqSecretConfig
> = async ({ ctx, publicConfig, secretConfig, submissionPayload }) => {
  const parsedPayload = mcqSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Please select an option"
    );
  }

  const parsedPublic = mcqPublicConfigSchema.safeParse(publicConfig);
  const parsedSecret = mcqSecretConfigSchema.safeParse(secretConfig);
  if (!parsedPublic.success || !parsedSecret.success) {
    throw new Error(`Invalid mcq config for question ${ctx.questionId}`);
  }

  const validOptionIds = new Set(parsedPublic.data.options.map((o) => o.id));
  if (!validOptionIds.has(parsedPayload.data.optionId)) {
    throw createValidationError("Selected option is not valid for this question");
  }

  const isCorrect = parsedPayload.data.optionId === parsedSecret.data.correctOptionId;
  const explanationOnSolve = parsedSecret.data.explanationOnSolve;

  if (isCorrect) {
    return {
      isCorrect: true,
      gradingStatus: "graded",
      qualityScore: 1,
      flagStatus: "none",
      triggerCooldown: false,
      explainableFeedback: {
        summary: explanationOnSolve
          ? `Correct! ${explanationOnSolve}`
          : "Correct choice!",
        qualityScore: 1,
        maxPoints: ctx.maxPoints,
        ...(explanationOnSolve ? { explanationOnSolve } : {}),
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-mcq",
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
      summary: "That option isn't right yet. Check the booth showcase and try again.",
      qualityScore: 0,
      maxPoints: ctx.maxPoints,
      improvementTip: "Look closely at the booth poster or ask a booth helper before retrying.",
    },
    gradingAudit: {
      model: "deterministic",
      promptVersion: "v2-mcq",
      confidence: "high",
    },
  };
};
