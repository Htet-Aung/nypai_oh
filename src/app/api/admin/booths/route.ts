import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, questions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminBoothDTO } from "@/types/api";
import { toAdminBoothDTO, writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const createBoothSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9_-]{3,40}$/, "Booth ID must be 3-40 lowercase alphanumeric/underscore characters")
    .optional(),
  courseCode: z.string().trim().min(1, "Course code is required").max(20),
  courseName: z.string().trim().min(2, "Course name is required").max(160),
  jaeRange: z.string().trim().max(60).nullable().optional(),
  courseUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Course URL must start with http:// or https://")
    .nullable()
    .optional(),
  title: z.string().trim().min(2, "Booth title is required").max(160),
  locationHint: z.string().trim().min(2, "Location hint is required").max(240),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const [boothRows, questionRows] = await Promise.all([
    db.select().from(booths).orderBy(asc(booths.sortOrder), asc(booths.createdAt)),
    db.select({ boothId: questions.boothId, isActive: questions.isActive }).from(questions),
  ]);

  const counts = new Map<string, { total: number; active: number }>();
  for (const q of questionRows) {
    const entry = counts.get(q.boothId) ?? { total: 0, active: 0 };
    entry.total += 1;
    if (q.isActive) entry.active += 1;
    counts.set(q.boothId, entry);
  }

  const dtos: AdminBoothDTO[] = boothRows.map((b) => {
    const c = counts.get(b.id) ?? { total: 0, active: 0 };
    return toAdminBoothDTO(b, c.total, c.active);
  });

  return jsonOk(dtos);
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

  const parsed = createBoothSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid booth payload",
      400
    );
  }

  const now = Date.now();
  const data = parsed.data;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; boothId: string }
  > => {
    const existingBooths = await tx
      .select({ id: booths.id, sortOrder: booths.sortOrder })
      .from(booths);

    const boothId = data.id || `booth_${nanoid(8)}`;
    if (existingBooths.some((b) => b.id === boothId)) {
      return {
        ok: false,
        code: "DUPLICATE_BOOTH_ID",
        message: `Booth ID "${boothId}" already exists`,
        status: 409,
      };
    }

    const maxSort = existingBooths.reduce((max, b) => Math.max(max, b.sortOrder), 0);
    const sortOrder = data.sortOrder ?? maxSort + 1;

    await tx.insert(booths).values({
      id: boothId,
      courseCode: data.courseCode.toUpperCase(),
      courseName: data.courseName,
      jaeRange: data.jaeRange ? data.jaeRange : null,
      courseUrl: data.courseUrl ? data.courseUrl : null,
      title: data.title,
      locationHint: data.locationHint,
      sortOrder,
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "BOOTH_CREATE",
        targetId: boothId,
        details: {
          courseCode: data.courseCode.toUpperCase(),
          title: data.title,
          sortOrder,
          isActive: data.isActive,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true, boothId };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const [created] = await db
    .select()
    .from(booths)
    .where(eq(booths.id, txResult.boothId))
    .limit(1);

  if (!created) {
    return jsonError("INTERNAL_ERROR", "Failed to load created booth", 500);
  }

  return jsonOk(toAdminBoothDTO(created, 0, 0), { status: 201 });
}
