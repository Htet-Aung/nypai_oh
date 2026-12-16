import { NextResponse, type NextRequest } from "next/server";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { toCsvWithBom } from "@/lib/utils/csv";
import { jsonError } from "@/lib/utils/http";
import {
  formatTimestampForFilename,
  syncExpiredPlayerRuns,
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
  await syncExpiredPlayerRuns(now);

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
    const items = await queryParticipantsLog(sessionId, search, now);
    csvContent = toCsvWithBom(
      [
        "Player Code",
        "Nickname",
        "Session",
        "Run Status",
        "Total Points",
        "Solved (Before Cutoff)",
        "AI-Assisted Questions",
        "Calculated Tier",
        "Seeded Points",
        "Seeded Solved",
        "In Waiting Room",
        "Joined At (ISO)",
        "Last Seen At (ISO)",
        "Finished At (ISO)",
        "Redeemed At (ISO)",
        "Redeemed Tier Snapshot",
      ],
      items.map((r) => [
        r.playerCode,
        r.nickname,
        r.sessionName,
        r.runStatus,
        r.totalPoints,
        r.solvedBeforeCutoffCount,
        r.aiAssistedCluesCount,
        r.currentTierName ?? "None",
        r.seededPoints,
        r.seededSolvedCount,
        r.inWaitingRoom ? "TRUE" : "FALSE",
        formatIso(r.joinedAt),
        formatIso(r.lastSeenAt),
        formatIso(r.finishedAt),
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
        "Prompt Title",
        "Question Type",
        "Attempt #",
        "Grading Status",
        "Flag Status",
        "Is Correct",
        "Quality Score",
        "Points Awarded",
        "Hint Multiplier",
        "Override Points",
        "Override Note",
        "Before Cutoff",
        "Submitted Payload JSON",
        "Explainable Feedback JSON",
        "Grading Audit JSON",
      ],
      items.map((r) => [
        formatIso(r.createdAt),
        r.sessionId,
        r.playerCode,
        r.playerNickname,
        r.courseCode,
        r.promptTitle,
        r.questionType,
        r.attemptNumber,
        r.gradingStatus,
        r.flagStatus,
        r.isCorrect ? "TRUE" : "FALSE",
        r.qualityScore,
        r.pointsAwarded,
        r.hintMultiplierApplied,
        r.adminOverridePoints ?? "",
        r.adminOverrideNote ?? "",
        r.beforeCutoff ? "TRUE" : "FALSE",
        r.submittedPayloadJson,
        r.explainableFeedbackJson,
        r.gradingAuditJson,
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
        r.playerCode ?? "",
        r.playerNickname ?? "",
        r.courseCode ?? "",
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
