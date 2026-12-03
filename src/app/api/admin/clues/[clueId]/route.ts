import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clues } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { validateClueConfigsByType } from "@/types/clue";
import {
  safeParseJsonObject,
  toAdminClueDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const patchClueSchema = z.object({
  courseCode: z.string().trim().min(1).max(20).optional(),
  courseName: z.string().trim().min(1).max(160).optional(),
  jaeRange: z.string().trim().max(80).nullable().optional(),
  courseUrl: z
    .string()
    .trim()
    .url("Course URL must be a valid URL")
    .nullable()
    .optional()
    .or(z.literal("")),
  title: z.string().trim().min(1).max(160).optional(),
  locationHint: z.string().trim().min(1).max(240).optional(),
  narrativeText: z.string().trim().min(1).max(2000).optional(),
  imageUrl: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  clueType: z.string().trim().min(1).max(60).optional(),
  publicConfig: z.record(z.unknown()).optional(),
  secretConfig: z.record(z.unknown()).optional(),
  aiHintContext: z.string().max(2000).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ clueId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { clueId } = await context.params;
  const [existing] = await db
    .select()
    .from(clues)
    .where(eq(clues.id, clueId))
    .limit(1);
  if (!existing) {
    return jsonError("CLUE_NOT_FOUND", "Clue station not found", 404);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = patchClueSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid clue update",
      400
    );
  }

  const patch = parsed.data;
  const nextClueType = patch.clueType ?? existing.clueType;
  const nextPublicConfig =
    patch.publicConfig ?? safeParseJsonObject(existing.publicConfigJson);
  const nextSecretConfig =
    patch.secretConfig ?? safeParseJsonObject(existing.secretConfigJson);

  const configCheck = validateClueConfigsByType(
    nextClueType,
    nextPublicConfig,
    nextSecretConfig
  );
  if (!configCheck.ok) {
    return jsonError("INVALID_CLUE_CONFIG", configCheck.message, 400);
  }

  const now = Date.now();

  await db
    .update(clues)
    .set({
      courseCode:
        patch.courseCode !== undefined
          ? patch.courseCode.toUpperCase()
          : existing.courseCode,
      courseName: patch.courseName ?? existing.courseName,
      jaeRange:
        patch.jaeRange !== undefined ? patch.jaeRange || null : existing.jaeRange,
      courseUrl:
        patch.courseUrl !== undefined ? patch.courseUrl || null : existing.courseUrl,
      title: patch.title ?? existing.title,
      locationHint: patch.locationHint ?? existing.locationHint,
      narrativeText: patch.narrativeText ?? existing.narrativeText,
      imageUrl:
        patch.imageUrl !== undefined ? patch.imageUrl || null : existing.imageUrl,
      clueType: nextClueType,
      publicConfigJson: JSON.stringify(configCheck.publicConfig),
      secretConfigJson: JSON.stringify(configCheck.secretConfig),
      aiHintContext:
        patch.aiHintContext !== undefined
          ? patch.aiHintContext.trim()
          : existing.aiHintContext,
      sortOrder: patch.sortOrder ?? existing.sortOrder,
      isActive: patch.isActive ?? existing.isActive,
      updatedAt: now,
    })
    .where(eq(clues.id, clueId));

  const [updated] = await db
    .select()
    .from(clues)
    .where(eq(clues.id, clueId))
    .limit(1);
  if (!updated) {
    return jsonError("INTERNAL_ERROR", "Failed to load updated clue", 500);
  }

  await writeAuditLog({
    actorRole: auth.session.role,
    action: "CLUE_UPDATE",
    targetId: clueId,
    details: {
      courseCode: updated.courseCode,
      title: updated.title,
      isActive: updated.isActive,
      sortOrder: updated.sortOrder,
    },
    createdAt: now,
  });

  return jsonOk(toAdminClueDTO(updated));
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ clueId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { clueId } = await context.params;
  const [existing] = await db
    .select()
    .from(clues)
    .where(eq(clues.id, clueId))
    .limit(1);
  if (!existing) {
    return jsonError("CLUE_NOT_FOUND", "Clue station not found", 404);
  }

  await db.delete(clues).where(eq(clues.id, clueId));

  await writeAuditLog({
    actorRole: auth.session.role,
    action: "CLUE_DELETE",
    targetId: clueId,
    details: {
      courseCode: existing.courseCode,
      title: existing.title,
    },
  });

  return jsonOk({ deletedId: clueId });
}
