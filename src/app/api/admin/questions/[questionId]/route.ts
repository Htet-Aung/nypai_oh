import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, playerAssignments, questions, submissions, type QuestionRow } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { validateQuestionConfigsByType } from "@/types/question";
import {
  safeParseJsonObject,
  toAdminQuestionDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const patchQuestionSchema = z.object({
  boothId: z.string().trim().min(1).optional(),
  variantLabel: z.string().trim().min(1).max(60).optional(),
  promptTitle: z.string().trim().min(2).max(160).optional(),
  narrativeText: z.string().trim().min(5).max(2000).optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  questionType: z.string().trim().min(1).max(40).optional(),
  maxPoints: z.coerce.number().int().min(1).max(1000).optional(),
  publicConfig: z.record(z.string(), z.unknown()).optional(),
  secretConfig: z.record(z.string(), z.unknown()).optional(),
  aiHintContext: z.string().trim().max(2000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ questionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { questionId } = await context.params;
  const now = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = patchQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid question update",
      400
    );
  }

  const d = parsed.data;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; updated: QuestionRow; booth: { title: string; courseCode: string } }
  > => {
    const [existing] = await tx
      .select()
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: "QUESTION_NOT_FOUND",
        message: "Question not found",
        status: 404,
      };
    }

    const nextBoothId = d.boothId ?? existing.boothId;
    const [boothRow] = await tx
      .select({ id: booths.id, title: booths.title, courseCode: booths.courseCode })
      .from(booths)
      .where(eq(booths.id, nextBoothId))
      .limit(1);

    if (!boothRow) {
      return {
        ok: false,
        code: "BOOTH_NOT_FOUND",
        message: "Target booth not found",
        status: 404,
      };
    }

    const nextType = d.questionType ?? existing.questionType;
    const nextPublicConfig = d.publicConfig ?? safeParseJsonObject(existing.publicConfigJson);
    const nextSecretConfig = d.secretConfig ?? safeParseJsonObject(existing.secretConfigJson);

    const validation = validateQuestionConfigsByType(
      nextType,
      nextPublicConfig,
      nextSecretConfig
    );
    if (!validation.ok) {
      return {
        ok: false,
        code: "INVALID_QUESTION_CONFIG",
        message: validation.message,
        status: 400,
      };
    }

    await tx
      .update(questions)
      .set({
        boothId: nextBoothId,
        variantLabel: d.variantLabel ?? existing.variantLabel,
        promptTitle: d.promptTitle ?? existing.promptTitle,
        narrativeText: d.narrativeText ?? existing.narrativeText,
        imageUrl: d.imageUrl !== undefined ? (d.imageUrl ? d.imageUrl : null) : existing.imageUrl,
        questionType: nextType,
        maxPoints: d.maxPoints ?? existing.maxPoints,
        publicConfigJson: JSON.stringify(validation.publicConfig),
        secretConfigJson: JSON.stringify(validation.secretConfig),
        aiHintContext: d.aiHintContext ?? existing.aiHintContext,
        isActive: d.isActive ?? existing.isActive,
        updatedAt: now,
      })
      .where(eq(questions.id, questionId));

    const [updated] = await tx
      .select()
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!updated) {
      return {
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Question update failed",
        status: 500,
      };
    }

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "QUESTION_UPDATE",
        targetId: questionId,
        details: {
          boothId: updated.boothId,
          variantLabel: updated.variantLabel,
          promptTitle: updated.promptTitle,
          questionType: updated.questionType,
          maxPoints: updated.maxPoints,
          isActive: updated.isActive,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true, updated, booth: boothRow };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  return jsonOk(toAdminQuestionDTO(txResult.updated, txResult.booth));
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ questionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { questionId } = await context.params;
  const now = Date.now();

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
  > => {
    const [existing] = await tx
      .select()
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: "QUESTION_NOT_FOUND",
        message: "Question not found",
        status: 404,
      };
    }

    const [asgRows, subRows] = await Promise.all([
      tx
        .select({ id: playerAssignments.id })
        .from(playerAssignments)
        .where(eq(playerAssignments.questionId, questionId))
        .limit(1),
      tx
        .select({ id: submissions.id })
        .from(submissions)
        .where(eq(submissions.questionId, questionId))
        .limit(1),
    ]);

    if (asgRows.length > 0 || subRows.length > 0) {
      return {
        ok: false,
        code: "QUESTION_IN_USE",
        message:
          "Cannot delete a question variant that has already been dealt to players or has submissions. Set it inactive instead.",
        status: 409,
      };
    }

    await tx.delete(questions).where(eq(questions.id, questionId));

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "QUESTION_DELETE",
        targetId: questionId,
        details: {
          boothId: existing.boothId,
          variantLabel: existing.variantLabel,
          promptTitle: existing.promptTitle,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  return jsonOk({ deletedId: questionId });
}
