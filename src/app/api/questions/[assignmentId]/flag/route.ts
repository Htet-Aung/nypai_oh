import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { playerAssignments, players, submissions } from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { FlagSubmissionResponseDTO } from "@/types/api";

export const dynamic = "force-dynamic";

const flagBodySchema = z.object({
  submissionId: z.string().trim().min(1, "Submission ID is required"),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide at least 3 characters explaining why you are flagging this score")
    .max(500, "Flag reason must be 500 characters or fewer"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> }
) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { player } = auth;
  if (player.runStatus === "not_started") {
    return jsonError(
      "RUN_NOT_STARTED",
      "Please start your quest before flagging a submission.",
      403
    );
  }

  const { assignmentId } = await context.params;
  if (!assignmentId) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Assignment ID is required", 404);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON request body", 400);
  }

  const parsed = flagBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid flag request",
      400
    );
  }

  const assignmentRows = await db
    .select({
      id: playerAssignments.id,
      isExcludedByRescue: playerAssignments.isExcludedByRescue,
    })
    .from(playerAssignments)
    .where(
      and(
        eq(playerAssignments.id, assignmentId),
        eq(playerAssignments.playerId, player.id)
      )
    )
    .limit(1);

  const assignment = assignmentRows[0];
  if (!assignment || assignment.isExcludedByRescue) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Question assignment not found.", 404);
  }

  const subRows = await db
    .select({ id: submissions.id })
    .from(submissions)
    .where(
      and(
        eq(submissions.id, parsed.data.submissionId),
        eq(submissions.playerId, player.id),
        eq(submissions.assignmentId, assignmentId)
      )
    )
    .limit(1);

  const sub = subRows[0];
  if (!sub) {
    return jsonError(
      "SUBMISSION_NOT_FOUND",
      "Submission not found for this question.",
      404
    );
  }

  const now = Date.now();
  await db.transaction(async (tx) => {
    await tx
      .update(submissions)
      .set({
        flagStatus: "player_flagged",
        playerFlagReason: parsed.data.reason,
      })
      .where(eq(submissions.id, sub.id));

    await tx
      .update(players)
      .set({ lastSeenAt: now })
      .where(eq(players.id, player.id));
  });

  return jsonOk<FlagSubmissionResponseDTO>({
    submissionId: sub.id,
    flagStatus: "player_flagged",
    playerFlagReason: parsed.data.reason,
  });
}
