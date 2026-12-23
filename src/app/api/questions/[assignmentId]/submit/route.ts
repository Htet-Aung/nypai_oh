import { and, asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  aiHintUsages,
  booths,
  playerAssignments,
  players,
  questions,
  submissions,
} from "@/db/schema";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import {
  buildPlayerProgressSnapshot,
  DETERMINISTIC_COOLDOWN_MS,
  OPEN_TEXT_COOLDOWN_MS,
  OPEN_TEXT_MAX_ATTEMPTS,
  countUsedAttempts,
  isInjectionOnlySubmission,
  safeJsonObject,
} from "@/lib/game/player-state";
import { computeQuestionPoints } from "@/lib/game/scoring-engine";
import { isSubmissionWithinCutoff } from "@/lib/game/timer-engine";
import { jsonError, jsonOk } from "@/lib/utils/http";
import {
  evaluateQuestionSubmission,
  isSubmissionValidationError,
} from "@/modules/questions/server-evaluators";
import type { SubmitQuestionResponseDTO } from "@/types/api";
import {
  parseScoringConfig,
  type ExplainableFeedbackDTO,
} from "@/types/question";

export const dynamic = "force-dynamic";

const submitBodySchema = z.object({
  payload: z.record(z.string(), z.unknown()),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> }
) {
  const auth = await requirePlayerAuth(request, { allowSuperseded: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { player, session } = auth;
  const now = Date.now();

  // 1. Session active check
  if (session.status === "ended") {
    return jsonError("SESSION_ENDED", "This session has already ended.", 403);
  }
  if (session.status !== "active") {
    return jsonError(
      "SESSION_ENDED",
      "This session is not currently active.",
      403
    );
  }

  // 2. Player status checks in strict order
  if (player.runStatus === "superseded") {
    return jsonError(
      "PLAYER_SUPERSEDED",
      "This session has been replaced by a rescue run. Please scan your new rescue QR code or ask an admin.",
      403
    );
  }
  if (player.runStatus === "not_started") {
    return jsonError(
      "RUN_NOT_STARTED",
      "Please tap Start My Quest before submitting answers.",
      403
    );
  }
  if (player.runStatus === "paused") {
    return jsonError(
      "RUN_PAUSED",
      "Your timer is currently paused by an admin.",
      403
    );
  }
  if (player.runStatus === "ended") {
    return jsonError(
      "RUN_ENDED",
      "Your quest run has already ended.",
      403
    );
  }

  // 3. Hard cutoff / personal timer expiry check (strict now > runEndsAt)
  if (player.runEndsAt === null || now > player.runEndsAt) {
    await db
      .update(players)
      .set({
        runStatus: "ended",
        finishedAt: player.finishedAt ?? player.runEndsAt ?? now,
        pausedAt: null,
        pausedRemainingMs: null,
        lastSeenAt: now,
      })
      .where(and(eq(players.id, player.id), eq(players.runStatus, "running")));

    return jsonError(
      "TIME_EXPIRED",
      "Your personal quest timer has expired.",
      403
    );
  }

  // 4. Prize redemption lock
  if (player.redeemedAt !== null) {
    return jsonError(
      "ALREADY_REDEEMED",
      "Your prize has already been claimed; submissions are locked.",
      403
    );
  }

  // 5. Assignment ownership & non-excluded check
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
        eq(playerAssignments.playerId, player.id)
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

  // 6. Validate request body
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON request body", 400);
  }

  const parsedBody = submitBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsedBody.error.issues[0]?.message ?? "Invalid submission payload",
      400
    );
  }

  // 7. Cooldown & attempt cap checks
  const existingSubs = await db
    .select()
    .from(submissions)
    .where(
      and(
        eq(submissions.playerId, player.id),
        eq(submissions.assignmentId, assignmentId)
      )
    )
    .orderBy(asc(submissions.attemptNumber), asc(submissions.createdAt));

  const latestSub = existingSubs[existingSubs.length - 1] ?? null;
  const isOpenText = row.question.questionType === "open_text";

  if (isOpenText) {
    if (countUsedAttempts(existingSubs) >= OPEN_TEXT_MAX_ATTEMPTS) {
      return jsonError(
        "MAX_ATTEMPTS_REACHED",
        `Maximum of ${OPEN_TEXT_MAX_ATTEMPTS} attempts reached for this question.`,
        400
      );
    }
    if (latestSub) {
      const cooldownUntil = latestSub.createdAt + OPEN_TEXT_COOLDOWN_MS;
      if (now < cooldownUntil) {
        return jsonError(
          "COOLDOWN_ACTIVE",
          "Please wait a moment before submitting another revision.",
          429,
          cooldownUntil - now
        );
      }
    }
  } else if (existingSubs.some((s) => s.isCorrect)) {
    return jsonError("ALREADY_SOLVED", "You already solved this one.", 409);
  } else if (latestSub) {
    const cooldownUntil = latestSub.createdAt + DETERMINISTIC_COOLDOWN_MS;
    if (now < cooldownUntil) {
      return jsonError(
        "COOLDOWN_ACTIVE",
        "Cooldown active after an incorrect answer. Please double-check at the booth and try again.",
        429,
        cooldownUntil - now
      );
    }
  }

  // 8. Evaluate submission
  const scoringConfig = parseScoringConfig(session.scoringConfigJson);
  const attemptNumber = existingSubs.length + 1;
  const publicConfig = safeJsonObject(row.question.publicConfigJson);
  const secretConfig = safeJsonObject(row.question.secretConfigJson);

  let evalOutput;
  try {
    evalOutput = await evaluateQuestionSubmission({
      questionType: row.question.questionType,
      ctx: {
        sessionId: session.id,
        playerId: player.id,
        playerNickname: player.nickname,
        assignmentId: row.assignment.id,
        boothId: row.booth.id,
        boothTitle: row.booth.title,
        courseCode: row.booth.courseCode,
        questionId: row.question.id,
        promptTitle: row.question.promptTitle,
        narrativeText: row.question.narrativeText,
        maxPoints: row.question.maxPoints,
        attemptNumber,
        passQualityThreshold: scoringConfig.passQualityThreshold,
      },
      publicConfig,
      secretConfig,
      submissionPayload: parsedBody.data.payload,
    });
  } catch (error) {
    if (isSubmissionValidationError(error)) {
      return jsonError("VALIDATION_ERROR", error.message, 400);
    }
    console.error("Question evaluation error:", error);
    return jsonError(
      "EVALUATION_ERROR",
      "Unable to evaluate your submission right now.",
      500
    );
  }

  // 9. Hint usage & deterministic scoring
  const hintUsageRows = await db
    .select({ id: aiHintUsages.id })
    .from(aiHintUsages)
    .where(
      and(
        eq(aiHintUsages.playerId, player.id),
        eq(aiHintUsages.questionId, row.question.id)
      )
    )
    .limit(1);

  const hintCountOnQuestion = hintUsageRows.length > 0 ? 1 : 0;
  const pointsCalc = computeQuestionPoints({
    maxPoints: row.question.maxPoints,
    qualityScore: evalOutput.qualityScore,
    hintCountOnQuestion,
    ...(isOpenText ? {} : { tryNumber: attemptNumber }),
    config: scoringConfig,
  });

  const isFreeRetry =
    evalOutput.explainableFeedback.injection === "injection_only" &&
    !existingSubs.some(isInjectionOnlySubmission);
  const usedAttempts = countUsedAttempts(existingSubs) + (isFreeRetry ? 0 : 1);

  const explainableFeedback: ExplainableFeedbackDTO = {
    ...evalOutput.explainableFeedback,
    qualityScore: pointsCalc.clampedQuality,
    maxPoints: row.question.maxPoints,
    hintMultiplier: pointsCalc.hintMultiplier,
    ...(isOpenText ? {} : { attemptMultiplier: pointsCalc.attemptMultiplier }),
    pointsAwarded: pointsCalc.pointsAwarded,
    isFreeRetry: isFreeRetry || undefined,
  };

  const beforeCutoff = isSubmissionWithinCutoff({
    sessionStatus: session.status,
    runStatus: player.runStatus,
    runEndsAt: player.runEndsAt,
    now,
  });

  const submissionId = nanoid(12);

  const saved = await db.transaction(async (tx) => {
    // Another answer landed while this one was being marked: drop this one, so sending
    // several at once can't dodge the cooldown, the try limit or the points lost per try.
    const current = await tx
      .select({ id: submissions.id })
      .from(submissions)
      .where(
        and(
          eq(submissions.playerId, player.id),
          eq(submissions.assignmentId, assignmentId)
        )
      );
    if (current.length !== existingSubs.length) return false;

    await tx.insert(submissions).values({
      id: submissionId,
      sessionId: session.id,
      playerId: player.id,
      assignmentId: row.assignment.id,
      boothId: row.booth.id,
      questionId: row.question.id,
      attemptNumber,
      submittedPayloadJson: JSON.stringify(parsedBody.data.payload),
      gradingStatus: evalOutput.gradingStatus,
      isCorrect: evalOutput.isCorrect,
      qualityScore: pointsCalc.clampedQuality,
      pointsAwarded: pointsCalc.pointsAwarded,
      hintMultiplierApplied: pointsCalc.hintMultiplier,
      explainableFeedbackJson: JSON.stringify(explainableFeedback),
      gradingAuditJson: JSON.stringify(evalOutput.gradingAudit ?? {}),
      flagStatus: evalOutput.flagStatus,
      playerFlagReason: null,
      adminOverridePoints: null,
      adminOverrideNote: null,
      beforeCutoff,
      createdAt: now,
    });

    await tx
      .update(players)
      .set({ lastSeenAt: now })
      .where(eq(players.id, player.id));
    return true;
  });
  if (!saved) {
    return jsonError(
      "SUBMISSION_IN_PROGRESS",
      "Another answer was already being checked. Refresh to see the result.",
      409
    );
  }

  let cooldownUntilMs: number | null = null;
  if (isOpenText) {
    if (usedAttempts < OPEN_TEXT_MAX_ATTEMPTS) {
      cooldownUntilMs = now + OPEN_TEXT_COOLDOWN_MS;
    }
  } else if (evalOutput.triggerCooldown) {
    cooldownUntilMs = now + DETERMINISTIC_COOLDOWN_MS;
  }

  const snapshot = await buildPlayerProgressSnapshot({
    session,
    player: { ...player, lastSeenAt: now },
    serverNow: now,
  });

  return jsonOk<SubmitQuestionResponseDTO>({
    submissionId,
    isCorrect: evalOutput.isCorrect,
    gradingStatus: evalOutput.gradingStatus,
    flagStatus: evalOutput.flagStatus,
    qualityScore: pointsCalc.clampedQuality,
    pointsAwarded: pointsCalc.pointsAwarded,
    explainableFeedback,
    cooldownUntilMs,
    progress: snapshot.progress,
  });
}
