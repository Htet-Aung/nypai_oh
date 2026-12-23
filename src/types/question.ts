import type { ComponentType } from "react";
import { z } from "zod";

export const BUILT_IN_QUESTION_TYPES = [
  "open_text",
  "short_text",
  "mcq",
  "drag_match",
  "drag_order",
] as const;

export type BuiltInQuestionType = (typeof BUILT_IN_QUESTION_TYPES)[number];
export type QuestionType = BuiltInQuestionType | (string & {});

// ---------------------------------------------------------------------------
// 1. Explainable Grading, Rubric & Scoring Config Contracts
// ---------------------------------------------------------------------------

export const depthBandSchema = z.enum(["off_topic", "generic", "specific", "in_depth"]);
export type DepthBand = z.infer<typeof depthBandSchema>;

// One rubric for every written question. The AI only picks a level; code turns it into marks.
export const RUBRIC_LEVELS = [
  { id: "missing", label: "Missing", ratio: 0 },
  { id: "vague", label: "Vague", ratio: 0.45 },
  { id: "clear", label: "Clear", ratio: 0.8 },
  { id: "detailed", label: "Detailed", ratio: 1 },
] as const;
export const rubricLevelSchema = z.enum(["missing", "vague", "clear", "detailed"]);
export type RubricLevel = z.infer<typeof rubricLevelSchema>;

export function getRubricLevelRatio(level: RubricLevel): number {
  return RUBRIC_LEVELS.find((l) => l.id === level)?.ratio ?? 0;
}

/** Highest level reached by a score; also names scores saved before levels existed. */
export function getRubricLevelLabel(scoreRatio: number): string {
  return [...RUBRIC_LEVELS].reverse().find((l) => scoreRatio >= l.ratio)?.label ?? "Missing";
}

export const gradingStatusSchema = z.enum(["graded", "pending_review", "overridden"]);
export type GradingStatus = z.infer<typeof gradingStatusSchema>;

export const flagStatusSchema = z.enum([
  "none",
  "player_flagged",
  "ai_low_confidence",
  "resolved",
]);
export type FlagStatus = z.infer<typeof flagStatusSchema>;

export const rubricCriterionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  weight: z.number().positive().max(1),
  depthGuide: z.string().min(1),
});
export type RubricCriterion = z.infer<typeof rubricCriterionSchema>;

export interface RubricCriterionScoreDTO {
  criterionId: string;
  label: string;
  weight: number;
  scoreRatio: number;
  evidenceQuote: string;
  reason: string;
}

export interface ModuleNoteDTO {
  // mentioned: player named it; matched: answer relates to it; suggested: introduced by us
  kind: "mentioned" | "matched" | "suggested";
  courseCode: string;
  moduleName: string;
  year: number;
  connection?: string;
}

export interface ExplainableFeedbackDTO {
  summary: string;
  depthBand?: DepthBand;
  qualityScore: number; // q_i in [0, 1]
  maxPoints: number;
  hintMultiplier: number;
  attemptMultiplier?: number; // Only on question types with a definite right answer
  pointsAwarded: number;
  criteriaScores?: RubricCriterionScoreDTO[];
  improvementTip?: string;
  explanationOnSolve?: string;
  moduleNote?: ModuleNoteDTO;
  isOffSyllabus?: boolean;
  injection?: "mixed" | "injection_only";
  isFreeRetry?: boolean;
  isPendingReview?: boolean;
  isOverridden?: boolean;
  adminOverrideNote?: string | null;
}

export interface GradingAuditDTO {
  model: string;
  promptVersion: string;
  interactionId?: string | null;
  latencyMs?: number | null;
  confidence?: "high" | "medium" | "low";
  injectionSuspected?: boolean;
  injectionType?: "none" | "mixed" | "injection_only";
  injectionSignals?: string[];
  syllabusMatch?: "strong" | "related" | "none";
  matchedModules?: string[];
  unverifiedQuotes?: string[];
  isReusedReply?: boolean; // Same answer to the same question was marked before
  rubricSnapshot?: RubricCriterion[];
  criteriaScores?: RubricCriterionScoreDTO[];
  rawOutputText?: string;
  error?: string | null;
}

export const scoringConfigSchema = z.object({
  hintMultiplierByCount: z.array(z.number().min(0).max(1)).min(1).default([1.0, 0.85]),
  hintMultiplierFloor: z.number().min(0).max(1).default(0.7),
  // Share of points kept when solving on try 1, 2, 3...; the last value repeats. Not used for open_text.
  attemptMultiplierByTry: z.array(z.number().min(0).max(1)).min(1).default([1.0, 0.75, 0.5, 0.25]),
  completionBonusPoints: z.number().int().min(0).default(100),
  completionMinSolvedRatio: z.number().min(0).max(1).default(1.0),
  maxTimeBonusPoints: z.number().int().min(0).default(100),
  passQualityThreshold: z.number().min(0).max(1).default(0.4),
  pointsPerRescueSolvedDefault: z.number().int().min(0).default(85),
});
export type ScoringConfig = z.infer<typeof scoringConfigSchema>;

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  hintMultiplierByCount: [1.0, 0.85],
  hintMultiplierFloor: 0.7,
  attemptMultiplierByTry: [1.0, 0.75, 0.5, 0.25],
  completionBonusPoints: 100,
  completionMinSolvedRatio: 1.0,
  maxTimeBonusPoints: 100,
  passQualityThreshold: 0.4,
  pointsPerRescueSolvedDefault: 85,
};

export function parseScoringConfig(raw: unknown): ScoringConfig {
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    try {
      candidate = raw.trim() ? JSON.parse(raw) : {};
    } catch {
      return { ...DEFAULT_SCORING_CONFIG };
    }
  }
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return { ...DEFAULT_SCORING_CONFIG };
  }
  const parsed = scoringConfigSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ...DEFAULT_SCORING_CONFIG };
  }
  return parsed.data;
}

// ---------------------------------------------------------------------------
// 2. Five Phone-Friendly Question Formats: Public, Secret & Payload Schemas
// ---------------------------------------------------------------------------

// 2.1 open_text (LLM-Graded Open-Ended Written Response)
export const openTextPublicConfigSchema = z.object({
  promptPlaceholder: z
    .string()
    .min(1)
    .default("Share what you discovered at this booth..."),
  minChars: z.number().int().min(1).max(200).default(15),
  maxChars: z.number().int().min(50).max(2000).default(500),
  guidanceTip: z.string().optional(),
  // Player-friendly version of what the secret rubric looks for
  checklist: z.array(z.string().min(1)).max(5).optional(),
});
export type OpenTextPublicConfig = z.infer<typeof openTextPublicConfigSchema>;

export const openTextSecretConfigSchema = z.object({
  boothReferenceFacts: z.array(z.string().min(1)).min(1),
  rubricCriteria: z.array(rubricCriterionSchema).min(1),
  genericExampleWarning: z.string().min(1),
});
export type OpenTextSecretConfig = z.infer<typeof openTextSecretConfigSchema>;

export const openTextSubmissionPayloadSchema = z.object({
  answer: z.string().trim().min(1, "Please enter your answer").max(1000),
});
export type OpenTextSubmissionPayload = z.infer<typeof openTextSubmissionPayloadSchema>;

// 2.2 short_text (Deterministic Normalized Keyword / Short Text)
export const shortTextPublicConfigSchema = z.object({
  inputPlaceholder: z
    .string()
    .min(1)
    .default("Enter your answer or booth keyword..."),
  helperText: z.string().optional(),
});
export type ShortTextPublicConfig = z.infer<typeof shortTextPublicConfigSchema>;

export const shortTextSecretConfigSchema = z.object({
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  matchMode: z
    .enum(["exact_normalized", "contains_keyword"])
    .default("exact_normalized"),
});
export type ShortTextSecretConfig = z.infer<typeof shortTextSecretConfigSchema>;

export const shortTextSubmissionPayloadSchema = z.object({
  answer: z.string().trim().min(1, "Please enter an answer").max(120),
});
export type ShortTextSubmissionPayload = z.infer<typeof shortTextSubmissionPayloadSchema>;

// 2.3 mcq (Kahoot-Style Multiple Choice)
export const mcqOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});
export type McqOption = z.infer<typeof mcqOptionSchema>;

export const mcqPublicConfigSchema = z.object({
  question: z.string().min(1),
  options: z.array(mcqOptionSchema).min(2).max(6),
});
export type McqPublicConfig = z.infer<typeof mcqPublicConfigSchema>;

export const mcqSecretConfigSchema = z.object({
  correctOptionId: z.string().min(1),
  explanationOnSolve: z.string().optional(),
});
export type McqSecretConfig = z.infer<typeof mcqSecretConfigSchema>;

export const mcqSubmissionPayloadSchema = z.object({
  optionId: z.string().min(1, "Please select an option"),
});
export type McqSubmissionPayload = z.infer<typeof mcqSubmissionPayloadSchema>;

// 2.4 drag_match (Match Pairs — Drag + Tap-to-Pair Fallback)
export const matchItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});
export type MatchItem = z.infer<typeof matchItemSchema>;

export const dragMatchPublicConfigSchema = z.object({
  prompt: z.string().min(1),
  leftItems: z.array(matchItemSchema).min(2).max(8),
  rightItems: z.array(matchItemSchema).min(2).max(8),
});
export type DragMatchPublicConfig = z.infer<typeof dragMatchPublicConfigSchema>;

export const dragMatchSecretConfigSchema = z.object({
  correctPairs: z.record(z.string().min(1), z.string().min(1)),
  allowPartialCredit: z.boolean().optional(),
});
export type DragMatchSecretConfig = z.infer<typeof dragMatchSecretConfigSchema>;

export const dragMatchSubmissionPayloadSchema = z.object({
  pairs: z.record(z.string().min(1), z.string().min(1)),
});
export type DragMatchSubmissionPayload = z.infer<typeof dragMatchSubmissionPayloadSchema>;

// 2.5 drag_order (Sequence Ordering — Drag + Up/Down Buttons)
export const orderItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const dragOrderPublicConfigSchema = z.object({
  prompt: z.string().min(1),
  items: z.array(orderItemSchema).min(2).max(8),
});
export type DragOrderPublicConfig = z.infer<typeof dragOrderPublicConfigSchema>;

export const dragOrderSecretConfigSchema = z.object({
  correctOrder: z.array(z.string().min(1)).min(2),
  allowPartialCredit: z.boolean().optional(),
});
export type DragOrderSecretConfig = z.infer<typeof dragOrderSecretConfigSchema>;

export const dragOrderSubmissionPayloadSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1, "Please order the items"),
});
export type DragOrderSubmissionPayload = z.infer<typeof dragOrderSubmissionPayloadSchema>;

// ---------------------------------------------------------------------------
// 3. Pluggable Module Interface Contracts
// ---------------------------------------------------------------------------

export interface QuestionClientModuleProps<
  TPublicConfig = Record<string, unknown>,
> {
  assignmentId: string;
  questionId: string;
  boothId: string;
  courseCode: string;
  publicConfig: TPublicConfig;
  isSolved: boolean;
  isExpired: boolean;
  isPaused: boolean;
  isRedeemed: boolean;
  cooldownUntilMs: number | null;
  attemptsLeft: number | null; // null = no limit
  lastSubmittedPayload?: Record<string, unknown> | null;
  explainableFeedback: ExplainableFeedbackDTO | null;
  onSubmit: (payload: Record<string, unknown>) => Promise<{
    ok: boolean;
    isCorrect?: boolean;
    gradingStatus?: GradingStatus;
    qualityScore?: number;
    pointsAwarded?: number;
    explainableFeedback?: ExplainableFeedbackDTO;
    cooldownUntilMs?: number | null;
    errorMessage?: string;
  }>;
}

export interface QuestionEvaluationContext {
  sessionId: string;
  playerId: string;
  playerNickname: string;
  assignmentId: string;
  boothId: string;
  boothTitle: string;
  courseCode: string;
  questionId: string;
  promptTitle: string;
  narrativeText: string;
  maxPoints: number;
  attemptNumber: number;
  passQualityThreshold: number;
}

export interface QuestionEvaluationOutput {
  isCorrect: boolean;
  gradingStatus: GradingStatus;
  qualityScore: number; // q_i in [0, 1]
  flagStatus: FlagStatus;
  explainableFeedback: Omit<ExplainableFeedbackDTO, "hintMultiplier" | "pointsAwarded">;
  gradingAudit?: GradingAuditDTO;
  triggerCooldown?: boolean;
}

export type ServerQuestionEvaluator<
  TPublicConfig = Record<string, unknown>,
  TSecretConfig = Record<string, unknown>,
> = (args: {
  ctx: QuestionEvaluationContext;
  publicConfig: TPublicConfig;
  secretConfig: TSecretConfig;
  submissionPayload: unknown;
}) => Promise<QuestionEvaluationOutput>;

export interface RegisteredQuestionModule<
  TPublic = Record<string, unknown>,
  TSecret = Record<string, unknown>,
> {
  type: string;
  label: string;
  description: string;
  publicConfigSchema: z.ZodType<TPublic>;
  secretConfigSchema: z.ZodType<TSecret>;
  submissionPayloadSchema: z.ZodType<unknown>;
  defaultPublicConfig: TPublic;
  defaultSecretConfig: TSecret;
  ClientComponent: ComponentType<QuestionClientModuleProps<TPublic>>;
}

// ---------------------------------------------------------------------------
// 4. Shared Config Validation & Secret-Answer Extraction Helpers
// ---------------------------------------------------------------------------

export function validateQuestionConfigsByType(
  questionType: string,
  publicConfigRaw: unknown,
  secretConfigRaw: unknown
):
  | { ok: true; publicConfig: Record<string, unknown>; secretConfig: Record<string, unknown> }
  | { ok: false; message: string } {
  if (questionType === "open_text") {
    const pub = openTextPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) {
      return { ok: false, message: `Invalid open_text publicConfig: ${pub.error.message}` };
    }
    if (pub.data.minChars > pub.data.maxChars) {
      return {
        ok: false,
        message: "open_text publicConfig.minChars cannot exceed maxChars",
      };
    }
    const sec = openTextSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) {
      return { ok: false, message: `Invalid open_text secretConfig: ${sec.error.message}` };
    }
    const criteriaIds = new Set<string>();
    let weightSum = 0;
    for (const criterion of sec.data.rubricCriteria) {
      if (criteriaIds.has(criterion.id)) {
        return {
          ok: false,
          message: `Duplicate rubricCriteria id '${criterion.id}'`,
        };
      }
      criteriaIds.add(criterion.id);
      if (criterion.weight <= 0) {
        return {
          ok: false,
          message: `rubricCriteria '${criterion.id}' weight must be positive`,
        };
      }
      weightSum += criterion.weight;
    }
    if (Math.abs(weightSum - 1.0) > 0.02) {
      return {
        ok: false,
        message: `open_text rubricCriteria weights must sum to 1.0 (±0.02), got ${weightSum.toFixed(3)}`,
      };
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (questionType === "short_text") {
    const pub = shortTextPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) {
      return { ok: false, message: `Invalid short_text publicConfig: ${pub.error.message}` };
    }
    const sec = shortTextSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) {
      return { ok: false, message: `Invalid short_text secretConfig: ${sec.error.message}` };
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (questionType === "mcq") {
    const pub = mcqPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) {
      return { ok: false, message: `Invalid mcq publicConfig: ${pub.error.message}` };
    }
    const sec = mcqSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) {
      return { ok: false, message: `Invalid mcq secretConfig: ${sec.error.message}` };
    }
    const optionIds = new Set(pub.data.options.map((o) => o.id));
    if (optionIds.size !== pub.data.options.length) {
      return { ok: false, message: "mcq publicConfig.options must have unique IDs" };
    }
    if (!optionIds.has(sec.data.correctOptionId)) {
      return {
        ok: false,
        message: "mcq secretConfig.correctOptionId must match one of publicConfig.options[].id",
      };
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (questionType === "drag_match") {
    const pub = dragMatchPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) {
      return { ok: false, message: `Invalid drag_match publicConfig: ${pub.error.message}` };
    }
    const sec = dragMatchSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) {
      return { ok: false, message: `Invalid drag_match secretConfig: ${sec.error.message}` };
    }
    const leftIds = new Set(pub.data.leftItems.map((i) => i.id));
    const rightIds = new Set(pub.data.rightItems.map((i) => i.id));
    if (leftIds.size !== pub.data.leftItems.length || rightIds.size !== pub.data.rightItems.length) {
      return { ok: false, message: "drag_match leftItems and rightItems must have unique IDs" };
    }
    const pairEntries = Object.entries(sec.data.correctPairs);
    if (pairEntries.length !== leftIds.size) {
      return {
        ok: false,
        message: "drag_match secretConfig.correctPairs must map every item in publicConfig.leftItems",
      };
    }
    for (const [leftId, rightId] of pairEntries) {
      if (!leftIds.has(leftId)) {
        return {
          ok: false,
          message: `drag_match correctPairs key '${leftId}' does not match any leftItems[].id`,
        };
      }
      if (!rightIds.has(rightId)) {
        return {
          ok: false,
          message: `drag_match correctPairs value '${rightId}' does not match any rightItems[].id`,
        };
      }
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (questionType === "drag_order") {
    const pub = dragOrderPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) {
      return { ok: false, message: `Invalid drag_order publicConfig: ${pub.error.message}` };
    }
    const sec = dragOrderSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) {
      return { ok: false, message: `Invalid drag_order secretConfig: ${sec.error.message}` };
    }
    const itemIds = new Set(pub.data.items.map((i) => i.id));
    if (itemIds.size !== pub.data.items.length) {
      return { ok: false, message: "drag_order publicConfig.items must have unique IDs" };
    }
    const orderIds = new Set(sec.data.correctOrder);
    if (
      sec.data.correctOrder.length !== pub.data.items.length ||
      orderIds.size !== pub.data.items.length
    ) {
      return {
        ok: false,
        message: "drag_order secretConfig.correctOrder must contain every item ID exactly once",
      };
    }
    for (const id of sec.data.correctOrder) {
      if (!itemIds.has(id)) {
        return {
          ok: false,
          message: `drag_order correctOrder id '${id}' does not match any publicConfig.items[].id`,
        };
      }
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (
    typeof publicConfigRaw === "object" &&
    publicConfigRaw !== null &&
    !Array.isArray(publicConfigRaw) &&
    typeof secretConfigRaw === "object" &&
    secretConfigRaw !== null &&
    !Array.isArray(secretConfigRaw)
  ) {
    return {
      ok: true,
      publicConfig: publicConfigRaw as Record<string, unknown>,
      secretConfig: secretConfigRaw as Record<string, unknown>,
    };
  }

  return { ok: false, message: "publicConfig and secretConfig must be JSON objects" };
}

/**
 * Extracts exact secret strings (>= 3 chars) from secretConfigJson so the Gemini
 * Hint Service can redact them if an LLM ever accidentally echoes an answer.
 */
export function extractForbiddenAnswers(
  questionType: string,
  secretConfigRaw: unknown,
  publicConfigRaw?: unknown
): string[] {
  const forbidden: string[] = [];

  if (questionType === "short_text") {
    const parsed = shortTextSecretConfigSchema.safeParse(secretConfigRaw);
    if (parsed.success) {
      forbidden.push(...parsed.data.acceptedAnswers);
    }
  } else if (questionType === "mcq") {
    const sec = mcqSecretConfigSchema.safeParse(secretConfigRaw);
    const pub = mcqPublicConfigSchema.safeParse(publicConfigRaw);
    if (sec.success && pub.success) {
      const correctOption = pub.data.options.find(
        (opt) => opt.id === sec.data.correctOptionId
      );
      if (correctOption) {
        forbidden.push(correctOption.text);
      }
    }
  }

  return Array.from(
    new Set(
      forbidden
        .map((s) => s.trim())
        .filter((s) => s.length >= 3)
    )
  );
}
