import { desc } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonOk } from "@/lib/utils/http";
import {
  pickDefaultSession,
  syncExpiredPlayerRuns,
  toPublicSessionDTO,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin", "booth"]);
  if (!auth.ok) return auth.response;

  await syncExpiredPlayerRuns();

  const allSessions = await db
    .select()
    .from(sessions)
    .orderBy(desc(sessions.createdAt));

  const defaultSession = pickDefaultSession(allSessions);

  return jsonOk({
    sessions: allSessions.map(toPublicSessionDTO),
    defaultSessionId: defaultSession?.id ?? null,
  });
}
