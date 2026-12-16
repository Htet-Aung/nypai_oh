import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, questions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminQuestionDTO } from "@/types/api";
import { validateQuestionConfigsByType } from "@/types/question";
import { toAdminQuestionDTO, writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const createQuestionSchema = z.object({
  boothId: z.string().trim().min(1, "boothId is required"),
  variantLabel: z.string().trim().min(1, "Variant label is required").max(60),
  promptTitle: z.string().trim().min(2, "Prompt title is required").max(160),
  narrativeText: z.string().trim().min(5, "Narrative clue text is required").max(2000),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  questionType: z.string().trim().min(1).max(40),
  maxPoints: z.coerce.number().int().min(1).max(1000).default(100),
  publicConfig: z.record(z.string(), z.unknown()),
  secretConfig: z.record(z.string(), z.unknown()),
  aiHintContext: z.string().trim().max(2000).default(""),
  isActive: z.boolean().optional().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const boothFilter = (request.nextUrl.searchParams.get("boothId") ?? "").trim();

  const [boothRows, questionRows] = await Promise.all([
    db.select({ id: booths.id, title: booths.title, courseCode: booths.courseCode }).from(booths),
    boothFilter
      ? db
          .select()
          .from(questions)
          .where(eq(questions.boothId, boothFilter))
          .orderBy(asc(questions.createdAt))
      : db.select().from(questions).orderBy(asc(questions.createdAt)),
  ]);

  const boothMap = new Map(boothRows.map((b) => [b.id, b]));
  const dtos: AdminQuestionDTO[] = questionRows.map((q) =>
    toAdminQuestionDTO(q, boothMap.get(q.boothId))
  );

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

  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid question payload",
      400
    );
  }

  const d = parsed.data;
  const configValidation = validateQuestionConfigsByType(
    d.questionType,
    d.publicConfig,
    d.secretConfig
  );
  if (!configValidation.ok) {
    return jsonError("INVALID_QUESTION_CONFIG", configValidation.message, 400);
  }

  const now = Date.now();
  const questionId = `q_${nanoid(10)}`;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; booth: { title: string; courseCode: string } }
  > => {
    const [boothRow] = await tx
      .select({ id: booths.id, title: booths.title, courseCode: booths.courseCode })
      .from(booths)
      .where(eq(booths.id, d.boothId))
      .limit(1);

    if (!boothRow) {
      return {
        ok: false,
        code: "BOOTH_NOT_FOUND",
        message: "Target booth not found",
        status: 404,
      };
    }

    await tx.insert(questions).values({
      id: questionId,
      boothId: d.boothId,
      variantLabel: d.variantLabel,
      promptTitle: d.promptTitle,
      narrativeText: d.narrativeText,
      imageUrl: d.imageUrl ? d.imageUrl : null,
      questionType: d.questionType,
      maxPoints: d.maxPoints,
      publicConfigJson: JSON.stringify(configValidation.publicConfig),
      secretConfigJson: JSON.stringify(configValidation.secretConfig),
      aiHintContext: d.aiHintContext,
      isActive: d.isActive,
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "QUESTION_CREATE",
        targetId: questionId,
        details: {
          boothId: d.boothId,
          courseCode: boothRow.courseCode,
          variantLabel: d.variantLabel,
          promptTitle: d.promptTitle,
          questionType: d.questionType,
          maxPoints: d.maxPoints,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true, booth: boothRow };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const [created] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1);

  if (!created) {
    return jsonError("INTERNAL_ERROR", "Failed to load created question", 500);
  }

  return jsonOk(toAdminQuestionDTO(created, txResult.booth), { status: 201 });
}
