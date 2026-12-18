export {
  orderItemSchema,
  dragOrderPublicConfigSchema,
  dragOrderSecretConfigSchema,
  dragOrderSubmissionPayloadSchema,
  type OrderItem,
  type DragOrderPublicConfig,
  type DragOrderSecretConfig,
  type DragOrderSubmissionPayload,
} from "@/types/question";
import type { DragOrderPublicConfig, DragOrderSecretConfig } from "@/types/question";

export const defaultDragOrderPublicConfig: DragOrderPublicConfig = {
  prompt: "Arrange these steps in the correct sequence from first to last.",
  items: [
    { id: "s1", text: "Step 1" },
    { id: "s2", text: "Step 2" },
    { id: "s3", text: "Step 3" },
  ],
};

export const defaultDragOrderSecretConfig: DragOrderSecretConfig = {
  correctOrder: ["s1", "s2", "s3"],
  allowPartialCredit: false,
};
