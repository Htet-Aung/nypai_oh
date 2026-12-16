import { desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import {
  aiHintUsages,
  playerAssignments,
  players,
  rewardTiers,
  sessions,
  submissions,
  type PlayerAssignmentRow,
  type SubmissionRow,
} from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminPlayerSummaryDTO } from "@/types/api";
import {
  buildAdminPlayerSummary,
  syncExpiredPlayerRuns,
  toPublicSessionDTO,
  toRewardTierDTO,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;
  const now = Date.now();

  await syncExpiredPlayerRuns(now, db, sessionId);

  const [sessionRow] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!sessionRow) {
    return jsonError("SESSION_NOT_FOUND", "Session not found", 404);
  }

  const search = (request.nextUrl.searchParams.get("search") ?? "").trim().toLowerCase();
  const statusFilter = (request.nextUrl.searchParams.get("status") ?? "all").trim();

  const [playerRows, assignmentRows, subRows, hintRows, tierRawRows] = await Promise.all([
    db
      .select()
      .from(players)
      .where(eq(players.sessionId, sessionId))
      .orderBy(desc(players.joinedAt)),
    db
      .select()
      .from(playerAssignments)
      .where(eq(playerAssignments.sessionId, sessionId)),
    db.select().from(submissions).where(eq(submissions.sessionId, sessionId)),
    db.select().from(aiHintUsages).where(eq(aiHintUsages.sessionId, sessionId)),
    db.select().from(rewardTiers).orderBy(desc(rewardTiers.priority)),
  ]);

  const tiers = tierRawRows.map(toRewardTierDTO);

  const assignmentsByPlayer = new Map<string, PlayerAssignmentRow[]>();
  for (const asg of assignmentRows) {
    const list = assignmentsByPlayer.get(asg.playerId);
    if (list) list.push(asg);
    else assignmentsByPlayer.set(asg.playerId, [asg]);
  }

  const subsByPlayer = new Map<string, SubmissionRow[]>();
  for (const sub of subRows) {
    const list = subsByPlayer.get(sub.playerId);
    if (list) list.push(sub);
    else subsByPlayer.set(sub.playerId, [sub]);
  }

  const hintsByPlayer = new Map<string, Set<string>>();
  for (const hint of hintRows) {
    let set = hintsByPlayer.get(hint.playerId);
    if (!set) {
      set = new Set<string>();
      hintsByPlayer.set(hint.playerId, set);
    }
    set.add(hint.questionId);
  }

  let summaries: AdminPlayerSummaryDTO[] = playerRows.map((player) =>
    buildAdminPlayerSummary({
      player,
      session: sessionRow,
      assignments: assignmentsByPlayer.get(player.id) ?? [],
      submissions: subsByPlayer.get(player.id) ?? [],
      aiHintQuestionIds: hintsByPlayer.get(player.id) ?? new Set<string>(),
      tiers,
      serverNow: now,
    })
  );

  if (statusFilter && statusFilter !== "all") {
    if (statusFilter === "waiting_room") {
      summaries = summaries.filter(
        (p) => p.inWaitingRoom && p.runStatus !== "superseded"
      );
    } else {
      summaries = summaries.filter((p) => p.runStatus === statusFilter);
    }
  }

  if (search) {
    summaries = summaries.filter(
      (p) =>
        p.playerCode.toLowerCase().includes(search) ||
        p.nickname.toLowerCase().includes(search) ||
        (p.rescueReason?.toLowerCase().includes(search) ?? false) ||
        (p.currentTierName?.toLowerCase().includes(search) ?? false)
    );
  }

  return jsonOk({
    serverNow: now,
    session: toPublicSessionDTO(sessionRow),
    players: summaries,
  });
}
