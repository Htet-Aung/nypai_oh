export {
  matchItemSchema,
  dragMatchPublicConfigSchema,
  dragMatchSecretConfigSchema,
  dragMatchSubmissionPayloadSchema,
  type MatchItem,
  type DragMatchPublicConfig,
  type DragMatchSecretConfig,
  type DragMatchSubmissionPayload,
} from "@/types/question";
import type { DragMatchPublicConfig, DragMatchSecretConfig } from "@/types/question";

export const defaultDragMatchPublicConfig: DragMatchPublicConfig = {
  prompt: "Match each item on the left to its partner on the right.",
  leftItems: [
    { id: "l1", text: "Left Item 1" },
    { id: "l2", text: "Left Item 2" },
  ],
  rightItems: [
    { id: "r1", text: "Right Item 1" },
    { id: "r2", text: "Right Item 2" },
  ],
};

export const defaultDragMatchSecretConfig: DragMatchSecretConfig = {
  correctPairs: { l1: "r1", l2: "r2" },
  allowPartialCredit: false,
};
