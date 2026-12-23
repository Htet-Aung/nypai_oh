import { gradeOpenTextWithExplainability } from "@/lib/ai/grading-service";
import {
  openTextPublicConfigSchema,
  openTextSecretConfigSchema,
  openTextSubmissionPayloadSchema,
  type OpenTextPublicConfig,
  type OpenTextSecretConfig,
  type ServerQuestionEvaluator,
} from "@/types/question";

function createValidationError(message: string): Error {
  const err = new Error(message);
  err.name = "SubmissionValidationError";
  return err;
}

export const evaluateOpenText: ServerQuestionEvaluator<
  OpenTextPublicConfig,
  OpenTextSecretConfig
> = async ({ ctx, publicConfig, secretConfig, submissionPayload }) => {
  const parsedPayload = openTextSubmissionPayloadSchema.safeParse(submissionPayload);
  if (!parsedPayload.success) {
    throw createValidationError(
      parsedPayload.error.issues[0]?.message ?? "Please enter your answer."
    );
  }

  const parsedPublic = openTextPublicConfigSchema.safeParse(publicConfig);
  const minChars = parsedPublic.success ? parsedPublic.data.minChars : 15;
  const maxChars = parsedPublic.success ? parsedPublic.data.maxChars : 500;
  const answer = parsedPayload.data.answer;

  if (answer.length < minChars) {
    throw createValidationError(
      `Please write at least ${minChars} characters so we can evaluate your booth discovery.`
    );
  }
  if (answer.length > maxChars) {
    throw createValidationError(
      `Your answer must be ${maxChars} characters or fewer.`
    );
  }

  const parsedSecret = openTextSecretConfigSchema.safeParse(secretConfig);
  if (!parsedSecret.success) {
    return {
      isCorrect: false,
      gradingStatus: "pending_review",
      qualityScore: 0,
      flagStatus: "ai_low_confidence",
      triggerCooldown: true,
      explainableFeedback: {
        summary:
          "Your answer is saved! AI grading is busy — staff will review it shortly.",
        qualityScore: 0,
        maxPoints: ctx.maxPoints,
        isPendingReview: true,
        improvementTip:
          "You can keep exploring other booths while staff review this answer.",
      },
      gradingAudit: {
        model: "config_error",
        promptVersion: "v2.0-rai-rubric",
        confidence: "low",
        error: `Invalid open_text secretConfig: ${parsedSecret.error.issues[0]?.message ?? "schema error"}`,
      },
    };
  }

  const result = await gradeOpenTextWithExplainability({
    sessionId: ctx.sessionId,
    playerId: ctx.playerId,
    questionId: ctx.questionId,
    courseCode: ctx.courseCode,
    boothTitle: ctx.boothTitle,
    questionPrompt: ctx.promptTitle,
    narrativeText: ctx.narrativeText,
    boothReferenceFacts: parsedSecret.data.boothReferenceFacts,
    rubricCriteria: parsedSecret.data.rubricCriteria,
    genericExampleWarning: parsedSecret.data.genericExampleWarning,
    studentAnswer: answer,
  });

  const isCorrect =
    result.gradingStatus === "graded" &&
    result.qualityScore >= ctx.passQualityThreshold;

  const isInjectionOnly = result.injectionType === "injection_only";

  return {
    isCorrect,
    gradingStatus: result.gradingStatus,
    qualityScore: result.qualityScore,
    flagStatus: result.flagStatus,
    triggerCooldown: true,
    explainableFeedback: {
      summary: isInjectionOnly
        ? "There was no booth answer in there for us to mark. Tell us something real you saw!"
        : result.playerFeedback,
      depthBand: result.depthBand,
      qualityScore: result.qualityScore,
      maxPoints: ctx.maxPoints,
      criteriaScores: isInjectionOnly ? undefined : result.criteriaScores,
      improvementTip: isInjectionOnly ? undefined : result.improvementTip,
      moduleNote: result.moduleNote,
      isOffSyllabus: result.isOffSyllabus || undefined,
      injection: result.injectionType === "none" ? undefined : result.injectionType,
      isPendingReview: result.isPendingReview,
    },
    gradingAudit: result.gradingAudit,
  };
};
