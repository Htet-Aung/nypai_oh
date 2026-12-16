import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { generateJoinCode } from "@/lib/game/code-generator";
import { computeHardPlayCutoffAt } from "@/lib/game/timer-engine";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminSessionSummaryDTO } from "@/types/api";
import { DEFAULT_SCORING_CONFIG, scoringConfigSchema } from "@/types/question";
import {
  computeSessionStats,
  syncExpiredPlayerRuns,
  toPublicSessionDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const createSessionSchema = z.object({
  name: z.string().trim().min(2, "Session name is required").max(100),
  joinCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,10}$/, "Join code must be 4-10 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  returnRoomLocation: z
    .string()
    .trim()
    .min(2, "Return room location is required")
    .max(200)
    .default("SIT Block L, Level 3 — Starting Room"),
  playerDurationMinutes: z.coerce.number().int().min(5).max(180).default(45),
  walkBackBufferMinutes: z.coerce.number().int().min(0).max(120).default(15),
  returnByAt: z.number().int().positive().nullable().optional(),
  scoringConfig: scoringConfigSchema.optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  await syncExpiredPlayerRuns(now);

  const allSessions = await db
    .select()
    .from(sessions)
    .orderBy(desc(sessions.createdAt));

  const telemetryList = await Promise.all(
    allSessions.map((row) => computeSessionStats(row.id))
  );

  const summaries: AdminSessionSummaryDTO[] = allSessions.map((row, idx) => ({
    ...toPublicSessionDTO(row),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    telemetry: telemetryList[idx],
  }));

  return jsonOk({
    serverNow: now,
    sessions: summaries,
  });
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

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid session fields",
      400
    );
  }

  const now = Date.now();
  const requestedCode = parsed.data.joinCode ? parsed.data.joinCode : "";
  const returnByAt = parsed.data.returnByAt ?? null;
  const hardPlayCutoffAt = computeHardPlayCutoffAt(
    returnByAt,
    parsed.data.walkBackBufferMinutes
  );
  const scoringConfig = parsed.data.scoringConfig ?? DEFAULT_SCORING_CONFIG;

  const txResult = await db.transaction(async (tx): Promise<
    | { ok: false; code: string; message: string; status: number }
    | { ok: true; sessionId: string }
  > => {
    const existingRows = await tx
      .select({ joinCode: sessions.joinCode })
      .from(sessions);
    const existingCodes = new Set(existingRows.map((s) => s.joinCode));

    let joinCode: string;
    if (requestedCode) {
      if (existingCodes.has(requestedCode)) {
        return {
          ok: false,
          code: "DUPLICATE_JOIN_CODE",
          message: `Join code "${requestedCode}" is already in use`,
          status: 409,
        };
      }
      joinCode = requestedCode;
    } else {
      joinCode = generateJoinCode(existingCodes);
    }

    const sessionId = `ses_${nanoid(10)}`;

    await tx.insert(sessions).values({
      id: sessionId,
      name: parsed.data.name,
      joinCode,
      status: "draft",
      returnRoomLocation: parsed.data.returnRoomLocation,
      playerDurationMinutes: parsed.data.playerDurationMinutes,
      walkBackBufferMinutes: parsed.data.walkBackBufferMinutes,
      returnByAt,
      hardPlayCutoffAt,
      scoringConfigJson: JSON.stringify(scoringConfig),
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(
      {
        sessionId,
        actorRole: auth.session.role,
        action: "SESSION_CREATE",
        targetId: sessionId,
        details: {
          name: parsed.data.name,
          joinCode,
          returnRoomLocation: parsed.data.returnRoomLocation,
          playerDurationMinutes: parsed.data.playerDurationMinutes,
          walkBackBufferMinutes: parsed.data.walkBackBufferMinutes,
          returnByAt,
          hardPlayCutoffAt,
        },
        createdAt: now,
      },
      tx
    );

    return { ok: true, sessionId };
  });

  if (!txResult.ok) {
    return jsonError(txResult.code, txResult.message, txResult.status);
  }

  const [created] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, txResult.sessionId))
    .limit(1);

  if (!created) {
    return jsonError("INTERNAL_ERROR", "Failed to create session", 500);
  }

  const telemetry = await computeSessionStats(created.id);

  const summary: AdminSessionSummaryDTO = {
    ...toPublicSessionDTO(created),
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
    telemetry,
  };

  return jsonOk(summary, { status: 201 });
}
