import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { questions, submissions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  buildGradingQueueItemById,
  parseExplainableFeedback,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const overrideSchema = z.object({
  overridePoints: z.coerce.number().int().min(0, "Override points must be >= 0"),
  note: z.string().trim().min(3, "Override audit note must be at least 3 characters").max(500),
  markSolved: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { submissionId } = await context.params;
  const now = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = overrideSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid grade override payload",
      400
    );
  }

  const { overridePoints, note, markSolved } = parsed.data;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
  > => {
    const [sub] = await tx
      .select()
      .from(submissions)
      .where(eq(submissions.id, submissionId))
      .limit(1);

    if (!sub) {
      return {
        ok: false,
        code: "SUBMISSION_NOT_FOUND",
        message: "Submission not found",
        status: 404,
      };
    }

    const [questionRow] = await tx
      .select({ maxPoints: questions.maxPoints })
      .from(questions)
      .where(eq(questions.id, sub.questionId))
      .limit(1);

    const maxPoints = questionRow?.maxPoints ?? 100;
    if (overridePoints > maxPoints) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: `Override points (${overridePoints}) cannot exceed question maxPoints (${maxPoints})`,
        status: 400,
      };
    }

    const nextIsCorrect = markSolved ?? overridePoints > 0;
    const prevFeedback = parseExplainableFeedback(sub.explainableFeedbackJson);
    const nextFeedback = {
      ...prevFeedback,
      pointsAwarded: overridePoints,
      maxPoints,
      qualityScore:
        maxPoints > 0 ? Math.min(1, Math.max(0, overridePoints / maxPoints)) : 0,
      isPendingReview: false,
      isOverridden: true,
      adminOverrideNote: note,
    };

    await tx
      .update(submissions)
      .set({
        gradingStatus: "overridden",
        flagStatus: "resolved",
        adminOverridePoints: overridePoints,
        adminOverrideNote: note,
        pointsAwarded: overridePoints,
        isCorrect: nextIsCorrect,
        explainableFeedbackJson: JSON.stringify(nextFeedback),
      })
      .where(eq(submissions.id, submissionId));

    await writeAuditLog(
      {
        sessionId: sub.sessionId,
        actorRole: auth.session.role,
        action: "GRADE_OVERRIDE",
        targetId: sub.id,
        details: {
          playerId: sub.playerId,
          questionId: sub.questionId,
          previousPoints: sub.pointsAwarded,
          previousGradingStatus: sub.gradingStatus,
          previousFlagStatus: sub.flagStatus,
          overridePoints,
          isCorrect: nextIsCorrect,
          note,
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

  const updated = await buildGradingQueueItemById(submissionId);
  if (!updated) {
    return jsonError("SUBMISSION_NOT_FOUND", "Submission not found", 404);
  }

  return jsonOk(updated);
}
