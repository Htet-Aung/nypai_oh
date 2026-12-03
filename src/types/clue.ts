import type { ComponentType } from "react";
import { z } from "zod";

export const BUILT_IN_CLUE_TYPES = ["text", "mcq", "ai_scenario"] as const;
export type BuiltInClueType = (typeof BUILT_IN_CLUE_TYPES)[number];
export type ClueType = BuiltInClueType | (string & {});

// ---------------------------------------------------------------------------
// 1. Built-in Clue Config & Payload Schemas
// ---------------------------------------------------------------------------

export const textPublicConfigSchema = z.object({
  inputPlaceholder: z.string().min(1).default("Enter your answer or booth keyword..."),
  helperText: z.string().optional(),
});
export type TextPublicConfig = z.infer<typeof textPublicConfigSchema>;

export const textSecretConfigSchema = z.object({
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  matchMode: z.enum(["exact_normalized", "contains_keyword"]).default("exact_normalized"),
});
export type TextSecretConfig = z.infer<typeof textSecretConfigSchema>;

export const textSubmissionPayloadSchema = z.object({
  answer: z.string().trim().min(1, "Please enter an answer").max(120),
});
export type TextSubmissionPayload = z.infer<typeof textSubmissionPayloadSchema>;

// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------

export const aiScenarioPublicConfigSchema = z.object({
  requiresBoothCode: z.boolean().default(true),
  boothCodePrompt: z.string().optional(),
  scenarioTitle: z.string().min(1),
  scenarioSetup: z.string().min(1),
  actionPromptLabel: z.string().min(1).default("What do you do to survive?"),
  maxActionLength: z.number().int().min(40).max(300).default(180),
});
export type AiScenarioPublicConfig = z.infer<typeof aiScenarioPublicConfigSchema>;

export const aiScenarioSecretConfigSchema = z.object({
  acceptedBoothCodes: z.array(z.string().min(1)).default([]),
  scenarioContextForAi: z.string().min(1),
  survivalCriteriaRubric: z.string().min(1),
  autoPassAfterAttempts: z.number().int().min(1).max(5).default(2),
});
export type AiScenarioSecretConfig = z.infer<typeof aiScenarioSecretConfigSchema>;

export const aiScenarioSubmissionPayloadSchema = z.object({
  boothCode: z.string().trim().max(64).optional(),
  playerAction: z.string().trim().min(5, "Describe what you would do (min 5 chars)").max(300),
});
export type AiScenarioSubmissionPayload = z.infer<typeof aiScenarioSubmissionPayloadSchema>;

export const aiScenarioPublicResultSchema = z.object({
  survived: z.boolean(),
  storyTitle: z.string(),
  narrative: z.string(),
  playerAction: z.string(),
});
export type AiScenarioPublicResult = z.infer<typeof aiScenarioPublicResultSchema>;

// ---------------------------------------------------------------------------
// 2. Pluggable Module Interface Contracts
// ---------------------------------------------------------------------------

export interface ClueClientModuleProps<
  TPublicConfig = Record<string, unknown>,
  TPublicResult = Record<string, unknown>,
> {
  clueId: string;
  courseCode: string;
  publicConfig: TPublicConfig;
  isSolved: boolean;
  isExpired: boolean;
  isRedeemed: boolean;
  cooldownUntilMs: number | null;
  savedPublicResult: TPublicResult | null;
  onSubmit: (payload: Record<string, unknown>) => Promise<{
    ok: boolean;
    isCorrect?: boolean;
    feedback?: string;
    publicResult?: TPublicResult;
    cooldownUntilMs?: number;
  }>;
}

export interface ClueEvaluationContext {
  sessionId: string;
  playerId: string;
  playerNickname: string;
  clueId: string;
  courseCode: string;
  attemptNumber: number;
}

export interface ClueEvaluationOutput<
  TPublicResult = Record<string, unknown>,
> {
  isCorrect: boolean;
  feedback: string;
  publicResult?: TPublicResult;
}

export type ServerClueEvaluator<
  TPublicConfig = Record<string, unknown>,
  TSecretConfig = Record<string, unknown>,
> = (args: {
  ctx: ClueEvaluationContext;
  publicConfig: TPublicConfig;
  secretConfig: TSecretConfig;
  submissionPayload: unknown;
}) => Promise<ClueEvaluationOutput>;

export interface RegisteredClueModule<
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
  ClientComponent: ComponentType<ClueClientModuleProps<TPublic>>;
}

// ---------------------------------------------------------------------------
// 3. Shared Config Validation & Secret-Answer Extraction Helpers
// ---------------------------------------------------------------------------

export function validateClueConfigsByType(
  clueType: string,
  publicConfigRaw: unknown,
  secretConfigRaw: unknown
):
  | { ok: true; publicConfig: Record<string, unknown>; secretConfig: Record<string, unknown> }
  | { ok: false; message: string } {
  if (clueType === "text") {
    const pub = textPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) return { ok: false, message: `Invalid text publicConfig: ${pub.error.message}` };
    const sec = textSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) return { ok: false, message: `Invalid text secretConfig: ${sec.error.message}` };
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (clueType === "mcq") {
    const pub = mcqPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) return { ok: false, message: `Invalid mcq publicConfig: ${pub.error.message}` };
    const sec = mcqSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) return { ok: false, message: `Invalid mcq secretConfig: ${sec.error.message}` };
    const optionIds = new Set(pub.data.options.map((o) => o.id));
    if (!optionIds.has(sec.data.correctOptionId)) {
      return { ok: false, message: "mcq secretConfig.correctOptionId must match one of publicConfig.options[].id" };
    }
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  if (clueType === "ai_scenario") {
    const pub = aiScenarioPublicConfigSchema.safeParse(publicConfigRaw);
    if (!pub.success) return { ok: false, message: `Invalid ai_scenario publicConfig: ${pub.error.message}` };
    const sec = aiScenarioSecretConfigSchema.safeParse(secretConfigRaw);
    if (!sec.success) return { ok: false, message: `Invalid ai_scenario secretConfig: ${sec.error.message}` };
    return { ok: true, publicConfig: pub.data, secretConfig: sec.data };
  }

  // Forward-compatible for custom Wave 2 modules registered dynamically
  if (
    typeof publicConfigRaw === "object" &&
    publicConfigRaw !== null &&
    typeof secretConfigRaw === "object" &&
    secretConfigRaw !== null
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
  clueType: string,
  secretConfigRaw: unknown,
  publicConfigRaw?: unknown
): string[] {
  const forbidden: string[] = [];

  if (clueType === "text") {
    const parsed = textSecretConfigSchema.safeParse(secretConfigRaw);
    if (parsed.success) {
      forbidden.push(...parsed.data.acceptedAnswers);
    }
  } else if (clueType === "mcq") {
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
  } else if (clueType === "ai_scenario") {
    const sec = aiScenarioSecretConfigSchema.safeParse(secretConfigRaw);
    if (sec.success && sec.data.acceptedBoothCodes.length > 0) {
      forbidden.push(...sec.data.acceptedBoothCodes);
    }
  }

  return forbidden.filter((s) => s.trim().length >= 3);
}
