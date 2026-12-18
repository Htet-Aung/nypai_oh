"use client";

import type { ComponentType } from "react";
import type { z } from "zod";
import type {
  QuestionClientModuleProps,
  RegisteredQuestionModule,
} from "@/types/question";
import {
  defaultOpenTextPublicConfig,
  defaultOpenTextSecretConfig,
  openTextPublicConfigSchema,
  openTextSecretConfigSchema,
  openTextSubmissionPayloadSchema,
} from "./open-text/schema";
import { OpenTextQuestionView } from "./open-text/OpenTextQuestionView";
import {
  defaultShortTextPublicConfig,
  defaultShortTextSecretConfig,
  shortTextPublicConfigSchema,
  shortTextSecretConfigSchema,
  shortTextSubmissionPayloadSchema,
} from "./short-text/schema";
import { ShortTextQuestionView } from "./short-text/ShortTextQuestionView";
import {
  defaultMcqPublicConfig,
  defaultMcqSecretConfig,
  mcqPublicConfigSchema,
  mcqSecretConfigSchema,
  mcqSubmissionPayloadSchema,
} from "./mcq/schema";
import { McqQuestionView } from "./mcq/McqQuestionView";
import {
  defaultDragMatchPublicConfig,
  defaultDragMatchSecretConfig,
  dragMatchPublicConfigSchema,
  dragMatchSecretConfigSchema,
  dragMatchSubmissionPayloadSchema,
} from "./drag-match/schema";
import { DragMatchQuestionView } from "./drag-match/DragMatchQuestionView";
import {
  defaultDragOrderPublicConfig,
  defaultDragOrderSecretConfig,
  dragOrderPublicConfigSchema,
  dragOrderSecretConfigSchema,
  dragOrderSubmissionPayloadSchema,
} from "./drag-order/schema";
import { DragOrderQuestionView } from "./drag-order/DragOrderQuestionView";

type AnyRegisteredQuestionModule = RegisteredQuestionModule<
  Record<string, unknown>,
  Record<string, unknown>
>;

function registerModule<TPublic, TSecret>(
  mod: Omit<
    RegisteredQuestionModule<TPublic, TSecret>,
    "publicConfigSchema" | "secretConfigSchema"
  > & {
    publicConfigSchema: z.ZodType<TPublic, z.ZodTypeDef, unknown>;
    secretConfigSchema: z.ZodType<TSecret, z.ZodTypeDef, unknown>;
  }
): AnyRegisteredQuestionModule {
  return mod as unknown as AnyRegisteredQuestionModule;
}

const questionRegistry: Record<string, AnyRegisteredQuestionModule> = {
  open_text: registerModule({
    type: "open_text",
    label: "Open-Ended Reflection",
    description: "Short written response graded by AI against a booth rubric.",
    publicConfigSchema: openTextPublicConfigSchema,
    secretConfigSchema: openTextSecretConfigSchema,
    submissionPayloadSchema: openTextSubmissionPayloadSchema,
    defaultPublicConfig: defaultOpenTextPublicConfig,
    defaultSecretConfig: defaultOpenTextSecretConfig,
    ClientComponent: OpenTextQuestionView,
  }),
  short_text: registerModule({
    type: "short_text",
    label: "Short Answer",
    description: "Single-line keyword or code word checked deterministically.",
    publicConfigSchema: shortTextPublicConfigSchema,
    secretConfigSchema: shortTextSecretConfigSchema,
    submissionPayloadSchema: shortTextSubmissionPayloadSchema,
    defaultPublicConfig: defaultShortTextPublicConfig,
    defaultSecretConfig: defaultShortTextSecretConfig,
    ClientComponent: ShortTextQuestionView,
  }),
  mcq: registerModule({
    type: "mcq",
    label: "Multiple Choice",
    description: "2 to 6 tap-friendly options with cooldown on wrong taps.",
    publicConfigSchema: mcqPublicConfigSchema,
    secretConfigSchema: mcqSecretConfigSchema,
    submissionPayloadSchema: mcqSubmissionPayloadSchema,
    defaultPublicConfig: defaultMcqPublicConfig,
    defaultSecretConfig: defaultMcqSecretConfig,
    ClientComponent: McqQuestionView,
  }),
  drag_match: registerModule({
    type: "drag_match",
    label: "Match Pairs",
    description: "Pair items via drag-and-drop or tap-to-pair.",
    publicConfigSchema: dragMatchPublicConfigSchema,
    secretConfigSchema: dragMatchSecretConfigSchema,
    submissionPayloadSchema: dragMatchSubmissionPayloadSchema,
    defaultPublicConfig: defaultDragMatchPublicConfig,
    defaultSecretConfig: defaultDragMatchSecretConfig,
    ClientComponent: DragMatchQuestionView,
  }),
  drag_order: registerModule({
    type: "drag_order",
    label: "Sequence Order",
    description: "Arrange steps in order via drag handles or Up/Down buttons.",
    publicConfigSchema: dragOrderPublicConfigSchema,
    secretConfigSchema: dragOrderSecretConfigSchema,
    submissionPayloadSchema: dragOrderSubmissionPayloadSchema,
    defaultPublicConfig: defaultDragOrderPublicConfig,
    defaultSecretConfig: defaultDragOrderSecretConfig,
    ClientComponent: DragOrderQuestionView,
  }),
};

export function getQuestionModule(
  questionType: string
): AnyRegisteredQuestionModule | null {
  return questionRegistry[questionType] ?? null;
}

export function getQuestionViewComponent(
  questionType: string
): ComponentType<QuestionClientModuleProps<Record<string, unknown>>> | null {
  return questionRegistry[questionType]?.ClientComponent ?? null;
}

export function listQuestionModules(): AnyRegisteredQuestionModule[] {
  return Object.values(questionRegistry);
}
