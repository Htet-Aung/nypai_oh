import { NextResponse, type NextRequest } from "next/server";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { toCsvWithBom } from "@/lib/utils/csv";
import { jsonError } from "@/lib/utils/http";
import {
  formatTimestampForFilename,
  syncExpiredSessions,
} from "@/app/api/admin/_lib/helpers";
import {
  queryAiMessagesLog,
  queryAuditLog,
  queryParticipantsLog,
  querySubmissionsLog,
  type LogTab,
} from "@/app/api/admin/_lib/logs-query";

export const dynamic = "force-dynamic";

const VALID_TYPES = new Set<LogTab>(["participants", "submissions", "ai", "audit"]);

function formatIso(ms: number | null): string {
  return ms ? new Date(ms).toISOString() : "";
}

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  await syncExpiredSessions(now);

  const exportType = (request.nextUrl.searchParams.get("type") ?? "participants") as LogTab;
  if (!VALID_TYPES.has(exportType)) {
    return jsonError(
      "INVALID_EXPORT_TYPE",
      "type must be participants, submissions, ai, or audit",
      400
    );
  }

  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const search = request.nextUrl.searchParams.get("search") ?? undefined;

  let csvContent = "";

  if (exportType === "participants") {
    const items = await queryParticipantsLog(sessionId, search);
    csvContent = toCsvWithBom(
      [
        "Player Code",
        "Nickname",
        "Session",
        "Clues Solved (Before Cutoff)",
        "AI-Assisted Clues",
        "Calculated Tier",
        "Joined At (ISO)",
        "Last Seen At (ISO)",
        "Last Solved At (ISO)",
        "Redeemed At (ISO)",
        "Redeemed Tier Snapshot",
      ],
      items.map((r) => [
        r.playerCode,
        r.nickname,
        r.sessionName,
        r.solvedBeforeCutoffCount,
        r.aiAssistedCluesCount,
        r.currentTierName ?? "None",
        formatIso(r.joinedAt),
        formatIso(r.lastSeenAt),
        formatIso(r.lastSolvedAt),
        formatIso(r.redeemedAt),
        r.redeemedTierName ?? "",
      ])
    );
  } else if (exportType === "submissions") {
    const items = await querySubmissionsLog(sessionId, search);
    csvContent = toCsvWithBom(
      [
        "Timestamp (ISO)",
        "Session ID",
        "Player Code",
        "Nickname",
        "Course Code",
        "Clue Title",
        "Attempt #",
        "Is Correct",
        "Before Cutoff",
        "Submitted Payload JSON",
      ],
      items.map((r) => [
        formatIso(r.createdAt),
        r.sessionId,
        r.playerCode,
        r.playerNickname,
        r.courseCode,
        r.clueTitle,
        r.attemptNumber,
        r.isCorrect ? "TRUE" : "FALSE",
        r.beforeCutoff ? "TRUE" : "FALSE",
        r.submittedPayloadJson,
      ])
    );
  } else if (exportType === "ai") {
    const items = await queryAiMessagesLog(sessionId, search);
    csvContent = toCsvWithBom(
      [
        "Timestamp (ISO)",
        "Session ID",
        "Player Code",
        "Nickname",
        "Course Code",
        "Channel",
        "Role",
        "Latency (ms)",
        "Message Content",
      ],
      items.map((r) => [
        formatIso(r.createdAt),
        r.sessionId,
        r.playerCode,
        r.playerNickname,
        r.courseCode,
        r.channel,
        r.role,
        r.latencyMs ?? "",
        r.content,
      ])
    );
  } else {
    const items = await queryAuditLog(sessionId, search);
    csvContent = toCsvWithBom(
      ["Timestamp (ISO)", "Session ID", "Actor Role", "Action", "Target ID", "Details JSON"],
      items.map((r) => [
        formatIso(r.createdAt),
        r.sessionId ?? "",
        r.actorRole,
        r.action,
        r.targetId ?? "",
        r.detailsJson,
      ])
    );
  }

  const filename = `discovery-quest-${exportType}-${formatTimestampForFilename(now)}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
