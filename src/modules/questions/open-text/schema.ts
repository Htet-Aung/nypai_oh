export {
  openTextPublicConfigSchema,
  openTextSecretConfigSchema,
  openTextSubmissionPayloadSchema,
  type OpenTextPublicConfig,
  type OpenTextSecretConfig,
  type OpenTextSubmissionPayload,
} from "@/types/question";
import type { OpenTextPublicConfig, OpenTextSecretConfig } from "@/types/question";

export const defaultOpenTextPublicConfig: OpenTextPublicConfig = {
  promptPlaceholder: "Share what you discovered at this booth...",
  minChars: 15,
  maxChars: 500,
  guidanceTip: "Mention a specific detail or demo you observed at this SIT booth.",
};

export const defaultOpenTextSecretConfig: OpenTextSecretConfig = {
  boothReferenceFacts: [
    "Reference fact observed at the booth.",
  ],
  rubricCriteria: [
    {
      id: "detail",
      label: "Specific Booth Detail",
      weight: 0.5,
      depthGuide: "Names a concrete tool, demo, or concept from the booth.",
    },
    {
      id: "insight",
      label: "Personal Takeaway",
      weight: 0.5,
      depthGuide: "Explains why it matters or how it works.",
    },
  ],
  genericExampleWarning:
    "Generic answers like 'it is cool and uses AI' without booth specifics should score low.",
};
