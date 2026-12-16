import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, playerAssignments, questions, submissions, type BoothRow } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { toAdminBoothDTO, writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const patchBoothSchema = z.object({
  courseCode: z.string().trim().min(1).max(20).optional(),
  courseName: z.string().trim().min(2).max(160).optional(),
  jaeRange: z.string().trim().max(60).nullable().optional(),
  courseUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Course URL must start with http:// or https://")
    .nullable()
    .optional(),
  title: z.string().trim().min(2).max(160).optional(),
  locationHint: z.string().trim().min(2).max(240).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ boothId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { boothId } = await context.params;
  const now = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = patchBoothSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid booth update",
      400
    );
  }

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; updated: BoothRow; qCount: number; activeQCount: number }
  > => {
    const [existing] = await tx
      .select()
      .from(booths)
      .where(eq(booths.id, boothId))
      .limit(1);

    if (!existing) {
      return { ok: false, code: "BOOTH_NOT_FOUND", message: "Booth not found", status: 404 };
    }

    const d = parsed.data;
    const updates: Partial<BoothRow> = {
      courseCode: d.courseCode !== undefined ? d.courseCode.toUpperCase() : existing.courseCode,
      courseName: d.courseName !== undefined ? d.courseName : existing.courseName,
      jaeRange: d.jaeRange !== undefined ? (d.jaeRange ? d.jaeRange : null) : existing.jaeRange,
      courseUrl: d.courseUrl !== undefined ? (d.courseUrl ? d.courseUrl : null) : existing.courseUrl,
      title: d.title !== undefined ? d.title : existing.title,
      locationHint: d.locationHint !== undefined ? d.locationHint : existing.locationHint,
      sortOrder: d.sortOrder !== undefined ? d.sortOrder : existing.sortOrder,
      isActive: d.isActive !== undefined ? d.isActive : existing.isActive,
      updatedAt: now,
    };

    await tx.update(booths).set(updates).where(eq(booths.id, boothId));

    const [updated] = await tx.select().from(booths).where(eq(booths.id, boothId)).limit(1);
    if (!updated) {
      return { ok: false, code: "INTERNAL_ERROR", message: "Booth update failed", status: 500 };
    }

    const boothQuestions = await tx
      .select({ isActive: questions.isActive })
      .from(questions)
      .where(eq(questions.boothId, boothId));

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "BOOTH_UPDATE",
        targetId: boothId,
        details: {
          courseCode: updated.courseCode,
          title: updated.title,
          sortOrder: updated.sortOrder,
          isActive: updated.isActive,
        },
        createdAt: now,
      },
      tx
    );

    return {
      ok: true,
      updated,
      qCount: boothQuestions.length,
      activeQCount: boothQuestions.filter((q) => q.isActive).length,
    };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  return jsonOk(toAdminBoothDTO(txResult.updated, txResult.qCount, txResult.activeQCount));
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ boothId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { boothId } = await context.params;
  const now = Date.now();

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true }
  > => {
    const [existing] = await tx
      .select()
      .from(booths)
      .where(eq(booths.id, boothId))
      .limit(1);

    if (!existing) {
      return { ok: false, code: "BOOTH_NOT_FOUND", message: "Booth not found", status: 404 };
    }

    const [asgRows, subRows] = await Promise.all([
      tx
        .select({ id: playerAssignments.id })
        .from(playerAssignments)
        .where(eq(playerAssignments.boothId, boothId))
        .limit(1),
      tx
        .select({ id: submissions.id })
        .from(submissions)
        .where(eq(submissions.boothId, boothId))
        .limit(1),
    ]);

    if (asgRows.length > 0 || subRows.length > 0) {
      return {
        ok: false,
        code: "BOOTH_IN_USE",
        message:
          "Cannot delete a booth that has already been assigned to players or has submissions. Set it inactive instead.",
        status: 409,
      };
    }

    await tx.delete(booths).where(eq(booths.id, boothId));

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "BOOTH_DELETE",
        targetId: boothId,
        details: { courseCode: existing.courseCode, title: existing.title },
        createdAt: now,
      },
      tx
    );

    return { ok: true };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  return jsonOk({ deletedId: boothId });
}
