export {
  mcqOptionSchema,
  mcqPublicConfigSchema,
  mcqSecretConfigSchema,
  mcqSubmissionPayloadSchema,
  type McqOption,
  type McqPublicConfig,
  type McqSecretConfig,
  type McqSubmissionPayload,
} from "@/types/question";
import type { McqPublicConfig, McqSecretConfig } from "@/types/question";

export const defaultMcqPublicConfig: McqPublicConfig = {
  question: "Select the best answer based on this booth:",
  options: [
    { id: "a", text: "Option A" },
    { id: "b", text: "Option B" },
    { id: "c", text: "Option C" },
    { id: "d", text: "Option D" },
  ],
};

export const defaultMcqSecretConfig: McqSecretConfig = {
  correctOptionId: "a",
  explanationOnSolve: "Great job spotting the right detail at the booth!",
};
