import { evaluateDragMatch } from "@/modules/questions/drag-match/evaluator";
import { evaluateDragOrder } from "@/modules/questions/drag-order/evaluator";
import { evaluateMcq } from "@/modules/questions/mcq/evaluator";
import { evaluateShortText } from "@/modules/questions/short-text/evaluator";
import {
  openTextPublicConfigSchema,
  openTextSubmissionPayloadSchema,
  type GradingAuditDTO,
  type OpenTextPublicConfig,
  type OpenTextSecretConfig,
  type QuestionEvaluationContext,
  type QuestionEvaluationOutput,
  type ServerQuestionEvaluator,
} from "@/types/question";

export function isSubmissionValidationError(error: unknown): error is Error {
  return error instanceof Error && error.name === "SubmissionValidationError";
}

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

const evaluateOpenTextPendingFallback: ServerQuestionEvaluator<
  OpenTextPublicConfig,
  OpenTextSecretConfig
> = async ({ ctx, publicConfig, submissionPayload }) => {
  const parsedPayload = openTextSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Please enter your answer"
    );
  }

  const parsedPublic = openTextPublicConfigSchema.safeParse(publicConfig);
  const minChars = parsedPublic.success ? parsedPublic.data.minChars : 15;
  const maxChars = parsedPublic.success ? parsedPublic.data.maxChars : 500;
  const answerLen = parsedPayload.data.answer.length;

  if (answerLen < minChars) {
    throw createValidationError(
      `Please write at least ${minChars} characters so we can evaluate your booth discovery.`
    );
  }
  if (answerLen > maxChars) {
    throw createValidationError(
      `Your answer must be ${maxChars} characters or fewer.`
    );
  }

  const gradingAudit: GradingAuditDTO & { evaluatorType: string } = {
    model: "pending_fallback",
    promptVersion: "v2-pending-fallback",
    confidence: "low",
    evaluatorType: "pending_fallback",
  };

  return {
    isCorrect: false,
    gradingStatus: "pending_review",
    qualityScore: 0,
    flagStatus: "ai_low_confidence",
    triggerCooldown: true,
    explainableFeedback: {
      summary:
        "Your answer has been saved! AI grading is pending facilitator review.",
      qualityScore: 0,
      maxPoints: ctx.maxPoints,
      isPendingReview: true,
      improvementTip:
        "A facilitator will review your response shortly, or you may refine and resubmit if needed.",
    },
    gradingAudit,
  };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SERVER_EVALUATORS: Record<string, ServerQuestionEvaluator<any, any>> = {
  open_text: evaluateOpenTextPendingFallback,
  short_text: evaluateShortText,
  mcq: evaluateMcq,
  drag_match: evaluateDragMatch,
  drag_order: evaluateDragOrder,
};

export function getServerEvaluator(
  questionType: string
): ServerQuestionEvaluator | null {
  return SERVER_EVALUATORS[questionType] ?? null;
}

export async function evaluateQuestionSubmission(args: {
  questionType: string;
  ctx: QuestionEvaluationContext;
  publicConfig: Record<string, unknown>;
  secretConfig: Record<string, unknown>;
  submissionPayload: unknown;
}): Promise<QuestionEvaluationOutput> {
  const evaluator = getServerEvaluator(args.questionType);
  if (!evaluator) {
    throw createValidationError(`Unsupported question type: ${args.questionType}`);
  }

  return evaluator({
    ctx: args.ctx,
    publicConfig: args.publicConfig,
    secretConfig: args.secretConfig,
    submissionPayload: args.submissionPayload,
  });
}
