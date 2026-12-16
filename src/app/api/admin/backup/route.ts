import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import {
  aiHintUsages,
  aiMessages,
  auditLogs,
  booths,
  partyEntries,
  partyGames,
  partyRounds,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  sessions,
  submissions,
} from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError } from "@/lib/utils/http";
import {
  formatTimestampForFilename,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();

  try {
    const [
      sessionsRows,
      boothsRows,
      questionsRows,
      rewardTiersRows,
      playersRows,
      playerAssignmentsRows,
      submissionsRows,
      aiHintUsagesRows,
      aiMessagesRows,
      partyGamesRows,
      partyRoundsRows,
      partyEntriesRows,
      auditLogsRows,
    ] = await Promise.all([
      db.select().from(sessions),
      db.select().from(booths),
      db.select().from(questions),
      db.select().from(rewardTiers),
      db.select().from(players),
      db.select().from(playerAssignments),
      db.select().from(submissions),
      db.select().from(aiHintUsages),
      db.select().from(aiMessages),
      db.select().from(partyGames),
      db.select().from(partyRounds),
      db.select().from(partyEntries),
      db.select().from(auditLogs),
    ]);

    const counts = {
      sessions: sessionsRows.length,
      booths: boothsRows.length,
      questions: questionsRows.length,
      rewardTiers: rewardTiersRows.length,
      players: playersRows.length,
      playerAssignments: playerAssignmentsRows.length,
      submissions: submissionsRows.length,
      aiHintUsages: aiHintUsagesRows.length,
      aiMessages: aiMessagesRows.length,
      partyGames: partyGamesRows.length,
      partyRounds: partyRoundsRows.length,
      partyEntries: partyEntriesRows.length,
      auditLogs: auditLogsRows.length,
    };

    await writeAuditLog({
      actorRole: auth.session.role,
      action: "DB_BACKUP",
      details: { format: "json_snapshot", version: 2, counts },
      createdAt: now,
    });

    const snapshot = {
      exportedAt: new Date(now).toISOString(),
      exportedAtMs: now,
      version: 2,
      counts,
      tables: {
        sessions: sessionsRows,
        booths: boothsRows,
        questions: questionsRows,
        rewardTiers: rewardTiersRows,
        players: playersRows,
        playerAssignments: playerAssignmentsRows,
        submissions: submissionsRows,
        aiHintUsages: aiHintUsagesRows,
        aiMessages: aiMessagesRows,
        partyGames: partyGamesRows,
        partyRounds: partyRoundsRows,
        partyEntries: partyEntriesRows,
        auditLogs: auditLogsRows,
      },
    };

    const filename = `discovery-quest-v2-snapshot-${formatTimestampForFilename(now)}.json`;

    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Snapshot export error:", error);
    return jsonError("BACKUP_FAILED", "Failed to generate database snapshot", 500);
  }
}
