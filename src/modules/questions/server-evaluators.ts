import { evaluateDragMatch } from "@/modules/questions/drag-match/evaluator";
import { evaluateDragOrder } from "@/modules/questions/drag-order/evaluator";
import { evaluateMcq } from "@/modules/questions/mcq/evaluator";
import { evaluateOpenText } from "@/modules/questions/open-text/evaluator";
import { evaluateShortText } from "@/modules/questions/short-text/evaluator";
import type {
  QuestionEvaluationContext,
  QuestionEvaluationOutput,
  ServerQuestionEvaluator,
} from "@/types/question";

export function isSubmissionValidationError(error: unknown): error is Error {
  return error instanceof Error && error.name === "SubmissionValidationError";
}

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SERVER_EVALUATORS: Record<string, ServerQuestionEvaluator<any, any>> = {
  open_text: evaluateOpenText,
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
