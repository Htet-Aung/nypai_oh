import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { generateJoinCode } from "@/lib/game/code-generator";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminSessionSummaryDTO } from "@/types/api";
import {
  computeSessionStats,
  syncExpiredSessions,
  toPublicSessionDTO,
  writeAuditLog,
  type SessionTelemetryDTO,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const createSessionSchema = z.object({
  name: z.string().trim().min(2, "Session name is required").max(100),
  durationMinutes: z.coerce.number().int().min(5).max(180).default(45),
  joinCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,10}$/, "Join code must be 4-10 alphanumeric characters")
    .optional()
    .or(z.literal("")),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  await syncExpiredSessions(now);

  const allSessions = await db
    .select()
    .from(sessions)
    .orderBy(desc(sessions.createdAt));

  const statsList = await Promise.all(
    allSessions.map((row) => computeSessionStats(row.id))
  );

  const summaries: AdminSessionSummaryDTO[] = [];
  const telemetry: Record<string, SessionTelemetryDTO> = {};

  allSessions.forEach((row, idx) => {
    const stats = statsList[idx];
    summaries.push({
      ...toPublicSessionDTO(row),
      createdAt: row.createdAt,
      playerCount: stats.playerCount,
      redeemedCount: stats.redeemedCount,
      solvedSubmissionCount: stats.solvedSubmissionCount,
    });
    telemetry[row.id] = stats.telemetry;
  });

  return jsonOk({
    serverNow: now,
    sessions: summaries,
    telemetry,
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

  const existingRows = await db
    .select({ joinCode: sessions.joinCode })
    .from(sessions);
  const existingCodes = new Set(existingRows.map((s) => s.joinCode));

  const requestedCode = parsed.data.joinCode ? parsed.data.joinCode : "";
  let joinCode: string;
  if (requestedCode) {
    if (existingCodes.has(requestedCode)) {
      return jsonError(
        "DUPLICATE_JOIN_CODE",
        `Join code "${requestedCode}" is already in use`,
        409
      );
    }
    joinCode = requestedCode;
  } else {
    joinCode = generateJoinCode(existingCodes);
  }

  const now = Date.now();
  const sessionId = `ses_${nanoid(10)}`;

  await db.insert(sessions).values({
    id: sessionId,
    name: parsed.data.name,
    joinCode,
    status: "draft",
    durationMinutes: parsed.data.durationMinutes,
    startedAt: null,
    endsAt: null,
    endedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  const [created] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);
  if (!created) {
    return jsonError("INTERNAL_ERROR", "Failed to create session", 500);
  }

  await writeAuditLog({
    sessionId,
    actorRole: auth.session.role,
    action: "SESSION_CREATE",
    targetId: sessionId,
    details: {
      name: created.name,
      joinCode: created.joinCode,
      durationMinutes: created.durationMinutes,
    },
    createdAt: now,
  });

  const summary: AdminSessionSummaryDTO = {
    ...toPublicSessionDTO(created),
    createdAt: created.createdAt,
    playerCount: 0,
    redeemedCount: 0,
    solvedSubmissionCount: 0,
  };

  return jsonOk(summary, { status: 201 });
}
