import { z } from "zod";
import {
  humanOrAiPayloadSchema,
  type HumanOrAiPayload,
  type HumanOrAiPrompt,
} from "@/types/party-game";

export { humanOrAiPayloadSchema };
export type { HumanOrAiPayload, HumanOrAiPrompt };

export const humanOrAiScreeningItemSchema = z.object({
  entryId: z.string().min(1),
  isSafeForTv: z.boolean(),
  safetyReason: z.string().trim().max(200).optional(),
});

export const humanOrAiAiBatchSchema = z.object({
  screenings: z.array(humanOrAiScreeningItemSchema),
  aiImpostorAnswer: z.string().trim().min(2).max(180),
});

export type HumanOrAiAiBatchOutput = z.infer<typeof humanOrAiAiBatchSchema>;

export function parseHumanOrAiPrompt(raw: unknown): HumanOrAiPrompt {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id : "custom_hai",
    category:
      typeof obj.category === "string" && obj.category.trim()
        ? obj.category
        : "Campus Life",
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title
        : "Human or AI?",
    prompt:
      typeof obj.prompt === "string" && obj.prompt.trim()
        ? obj.prompt
        : "Type a witty, natural response to blend in!",
    maxChars:
      typeof obj.maxChars === "number" && Number.isFinite(obj.maxChars)
        ? Math.max(40, Math.min(180, Math.round(obj.maxChars)))
        : 140,
    fallbackAiAnswer:
      typeof obj.fallbackAiAnswer === "string" && obj.fallbackAiAnswer.trim()
        ? obj.fallbackAiAnswer
        : "Honestly, it always happens right when you least expect it.",
    fallbackDecoyAnswer:
      typeof obj.fallbackDecoyAnswer === "string" && obj.fallbackDecoyAnswer.trim()
        ? obj.fallbackDecoyAnswer
        : undefined,
  };
}

export function parseHumanOrAiPayload(raw: unknown): HumanOrAiPayload | null {
  const parsed = humanOrAiPayloadSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
