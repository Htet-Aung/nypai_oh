import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clues } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { validateClueConfigsByType } from "@/types/clue";
import { toAdminClueDTO, writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const createClueSchema = z.object({
  courseCode: z.string().trim().min(1, "Course code is required").max(20),
  courseName: z.string().trim().min(1, "Course name is required").max(160),
  jaeRange: z.string().trim().max(80).nullable().optional(),
  courseUrl: z
    .string()
    .trim()
    .url("Course URL must be a valid https:// or http:// URL")
    .nullable()
    .optional()
    .or(z.literal("")),
  title: z.string().trim().min(1, "Station title is required").max(160),
  locationHint: z.string().trim().min(1, "Location hint is required").max(240),
  narrativeText: z.string().trim().min(1, "Narrative prompt is required").max(2000),
  imageUrl: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  clueType: z.string().trim().min(1).max(60).default("text"),
  publicConfig: z.record(z.unknown()),
  secretConfig: z.record(z.unknown()),
  aiHintContext: z.string().max(2000).default(""),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(clues)
    .orderBy(asc(clues.sortOrder), asc(clues.createdAt));

  return jsonOk(rows.map(toAdminClueDTO));
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = createClueSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid clue data",
      400
    );
  }

  const data = parsed.data;
  const configCheck = validateClueConfigsByType(
    data.clueType,
    data.publicConfig,
    data.secretConfig
  );
  if (!configCheck.ok) {
    return jsonError("INVALID_CLUE_CONFIG", configCheck.message, 400);
  }

  const existing = await db.select({ sortOrder: clues.sortOrder }).from(clues);
  const maxOrder = existing.reduce((max, row) => Math.max(max, row.sortOrder), 0);

  const now = Date.now();
  const clueId = `clue_${nanoid(10)}`;

  await db.insert(clues).values({
    id: clueId,
    courseCode: data.courseCode.toUpperCase(),
    courseName: data.courseName,
    jaeRange: data.jaeRange || null,
    courseUrl: data.courseUrl || null,
    title: data.title,
    locationHint: data.locationHint,
    narrativeText: data.narrativeText,
    imageUrl: data.imageUrl || null,
    clueType: data.clueType,
    publicConfigJson: JSON.stringify(configCheck.publicConfig),
    secretConfigJson: JSON.stringify(configCheck.secretConfig),
    aiHintContext: data.aiHintContext.trim(),
    sortOrder: data.sortOrder ?? maxOrder + 1,
    isActive: data.isActive,
    createdAt: now,
    updatedAt: now,
  });

  const [created] = await db
    .select()
    .from(clues)
    .where(eq(clues.id, clueId))
    .limit(1);
  if (!created) {
    return jsonError("INTERNAL_ERROR", "Failed to create clue", 500);
  }

  await writeAuditLog({
    actorRole: auth.session.role,
    action: "CLUE_CREATE",
    targetId: clueId,
    details: {
      courseCode: created.courseCode,
      title: created.title,
      clueType: created.clueType,
    },
    createdAt: now,
  });

  return jsonOk(toAdminClueDTO(created), { status: 201 });
}
