import type { NextRequest } from "next/server";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { syncExpiredPlayerRuns } from "@/app/api/admin/_lib/helpers";
import {
  queryAiMessagesLog,
  queryAuditLog,
  queryParticipantsLog,
  querySubmissionsLog,
  type LogTab,
} from "@/app/api/admin/_lib/logs-query";

export const dynamic = "force-dynamic";

const VALID_TABS = new Set<LogTab>(["participants", "submissions", "ai", "audit"]);

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  await syncExpiredPlayerRuns(now);

  const tabParam = (request.nextUrl.searchParams.get("tab") ?? "participants") as LogTab;
  if (!VALID_TABS.has(tabParam)) {
    return jsonError("INVALID_TAB", "tab must be participants, submissions, ai, or audit", 400);
  }

  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const search = request.nextUrl.searchParams.get("search") ?? undefined;
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "250");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(1000, Math.max(1, Math.trunc(rawLimit)))
    : 250;

  let allItems: unknown[];
  if (tabParam === "participants") {
    allItems = await queryParticipantsLog(sessionId, search, now);
  } else if (tabParam === "submissions") {
    allItems = await querySubmissionsLog(sessionId, search);
  } else if (tabParam === "ai") {
    allItems = await queryAiMessagesLog(sessionId, search);
  } else {
    allItems = await queryAuditLog(sessionId, search);
  }

  return jsonOk({
    serverNow: now,
    tab: tabParam,
    totalCount: allItems.length,
    items: allItems.slice(0, limit),
  });
}
