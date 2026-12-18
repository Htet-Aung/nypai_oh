export {
  shortTextPublicConfigSchema,
  shortTextSecretConfigSchema,
  shortTextSubmissionPayloadSchema,
  type ShortTextPublicConfig,
  type ShortTextSecretConfig,
  type ShortTextSubmissionPayload,
} from "@/types/question";
import type { ShortTextPublicConfig, ShortTextSecretConfig } from "@/types/question";

export const defaultShortTextPublicConfig: ShortTextPublicConfig = {
  inputPlaceholder: "Enter your answer or booth keyword...",
  helperText: "Spelling is case-insensitive.",
};

export const defaultShortTextSecretConfig: ShortTextSecretConfig = {
  acceptedAnswers: ["example"],
  matchMode: "exact_normalized",
};
