import { matchesShortText } from "@/lib/game/text-normalize";
import {
  shortTextSecretConfigSchema,
  shortTextSubmissionPayloadSchema,
  type ServerQuestionEvaluator,
  type ShortTextPublicConfig,
  type ShortTextSecretConfig,
} from "@/types/question";

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

export const evaluateShortText: ServerQuestionEvaluator<
  ShortTextPublicConfig,
  ShortTextSecretConfig
> = async ({ ctx, secretConfig, submissionPayload }) => {
  const parsedPayload = shortTextSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Invalid short-text answer"
    );
  }

  const parsedSecret = shortTextSecretConfigSchema.safeParse(secretConfig);
  if (!parsedSecret.success) {
    throw new Error(`Invalid short_text secret config for question ${ctx.questionId}`);
  }

  const matched = matchesShortText({
    answer: parsedPayload.data.answer,
    acceptedAnswers: parsedSecret.data.acceptedAnswers,
    matchMode: parsedSecret.data.matchMode,
  });

  if (matched) {
    return {
      isCorrect: true,
      gradingStatus: "graded",
      qualityScore: 1,
      flagStatus: "none",
      triggerCooldown: false,
      explainableFeedback: {
        summary: "Correct! Your answer matches the verified booth keyword.",
        qualityScore: 1,
        maxPoints: ctx.maxPoints,
      },
      gradingAudit: {
        model: "deterministic",
        promptVersion: "v2-short-text",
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
      summary: "Not quite right — check the booth display or ask a booth helper.",
      qualityScore: 0,
      maxPoints: ctx.maxPoints,
      improvementTip: "Double-check the exact term at the booth and try again.",
    },
    gradingAudit: {
      model: "deterministic",
      promptVersion: "v2-short-text",
      confidence: "high",
    },
  };
};
