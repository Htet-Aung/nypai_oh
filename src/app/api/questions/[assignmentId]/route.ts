import { and, asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import {
  aiHintUsages,
  booths,
  playerAssignments,
  questions,
  submissions,
} from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import {
  buildPublicAssignmentDetail,
  lazyExpirePlayerIfNeeded,
} from "@/lib/game/player-state";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { PublicAssignmentDetailDTO } from "@/types/api";
import { parseScoringConfig } from "@/types/question";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> }
) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const now = Date.now();
  const currentPlayer = await lazyExpirePlayerIfNeeded(auth.player, now, true);

  if (currentPlayer.runStatus === "not_started") {
    return jsonError(
      "RUN_NOT_STARTED",
      "Please tap Start My Quest before viewing booth questions.",
      403
    );
  }

  const { assignmentId } = await context.params;
  if (!assignmentId) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Assignment ID is required", 404);
  }

  const assignmentRows = await db
    .select({
      assignment: playerAssignments,
      booth: booths,
      question: questions,
    })
    .from(playerAssignments)
    .innerJoin(booths, eq(playerAssignments.boothId, booths.id))
    .innerJoin(questions, eq(playerAssignments.questionId, questions.id))
    .where(
      and(
        eq(playerAssignments.id, assignmentId),
        eq(playerAssignments.playerId, currentPlayer.id)
      )
    )
    .limit(1);

  const row = assignmentRows[0];
  if (!row || row.assignment.isExcludedByRescue) {
    return jsonError(
      "ASSIGNMENT_NOT_FOUND",
      "Question assignment not found.",
      404
    );
  }

  const [subs, hintRows] = await Promise.all([
    db
      .select()
      .from(submissions)
      .where(
        and(
          eq(submissions.playerId, currentPlayer.id),
          eq(submissions.assignmentId, assignmentId)
        )
      )
      .orderBy(asc(submissions.attemptNumber), asc(submissions.createdAt)),
    db
      .select({ id: aiHintUsages.id })
      .from(aiHintUsages)
      .where(
        and(
          eq(aiHintUsages.playerId, currentPlayer.id),
          eq(aiHintUsages.questionId, row.question.id)
        )
      )
      .limit(1),
  ]);

  const scoringConfig = parseScoringConfig(auth.session.scoringConfigJson);
  const detail = buildPublicAssignmentDetail({
    row,
    subs,
    usedAiHint: hintRows.length > 0,
    scoringConfig,
    now,
  });

  return jsonOk<PublicAssignmentDetailDTO>(detail);
}
