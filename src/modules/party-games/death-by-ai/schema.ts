import { z } from "zod";
import {
  deathByAiPayloadSchema,
  type DeathByAiPayload,
  type DeathByAiPrompt,
  type DeathByAiVerdict,
} from "@/types/party-game";

export { deathByAiPayloadSchema };
export type { DeathByAiPayload, DeathByAiPrompt, DeathByAiVerdict };

export const deathByAiVerdictItemSchema = z.object({
  entryId: z.string().min(1),
  survived: z.boolean(),
  headline: z.string().trim().min(1).max(120),
  story: z.string().trim().min(1).max(320),
  tone: z.enum(["triumph", "chaos", "hilarious_demise"]).default("chaos"),
  flaggedUnsafe: z.boolean().optional().default(false),
  safetyReason: z.string().trim().max(200).optional(),
});

export const deathByAiBatchJudgeSchema = z.object({
  verdicts: z.array(deathByAiVerdictItemSchema),
});

export type DeathByAiBatchJudgeOutput = z.infer<typeof deathByAiBatchJudgeSchema>;

export function parseDeathByAiPrompt(raw: unknown): DeathByAiPrompt {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id : "custom",
    category:
      typeof obj.category === "string" && obj.category.trim()
        ? obj.category
        : "SIT Crisis Scenario",
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title
        : "Campus Survival Challenge",
    scenario:
      typeof obj.scenario === "string" && obj.scenario.trim()
        ? obj.scenario
        : "Submit your survival plan on your phone before the timer hits zero.",
    maxChars:
      typeof obj.maxChars === "number" && Number.isFinite(obj.maxChars)
        ? Math.max(40, Math.min(200, Math.round(obj.maxChars)))
        : 160,
  };
}

export function parseDeathByAiPayload(raw: unknown): DeathByAiPayload | null {
  const parsed = deathByAiPayloadSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function parseDeathByAiVerdict(raw: unknown): DeathByAiVerdict | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.survived !== "boolean" || typeof obj.story !== "string") {
    return null;
  }
  const tone =
    obj.tone === "triumph" || obj.tone === "chaos" || obj.tone === "hilarious_demise"
      ? obj.tone
      : obj.survived
        ? "triumph"
        : "hilarious_demise";

  return {
    entryId: typeof obj.entryId === "string" ? obj.entryId : "",
    playerCode: typeof obj.playerCode === "string" ? obj.playerCode : undefined,
    nickname: typeof obj.nickname === "string" ? obj.nickname : undefined,
    survived: obj.survived,
    headline:
      typeof obj.headline === "string" && obj.headline.trim()
        ? obj.headline
        : obj.survived
          ? "Against All Odds"
          : "Outsmarted by the Algorithm",
    story: obj.story,
    tone,
    flaggedUnsafe: obj.flaggedUnsafe === true,
    safetyReason:
      typeof obj.safetyReason === "string" && obj.safetyReason.trim()
        ? obj.safetyReason.trim()
        : undefined,
  };
}
