import { and, asc, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  aiHintUsages,
  aiMessages,
  booths,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  submissions,
} from "@/db/schema";
import { requestAntiSpoilerHint } from "@/lib/ai/hint-service";
import {
  checkHintCooldown,
  computeRemainingHints,
  MAX_HINTS_PER_PLAYER,
  MAX_HINTS_PER_QUESTION,
} from "@/lib/ai/rate-limit";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import { buildPublicAssignmentSummary, safeJsonObject } from "@/lib/game/player-state";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { parseScoringConfig } from "@/types/question";
import type {
  AiHintMessageDTO,
  AiHintThreadDTO,
  AskAiHintResponseDTO,
} from "@/types/api";

export const dynamic = "force-dynamic";

const askHintBodySchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Please type at least 2 characters for your hint question.")
    .max(240, "Hint questions must be 240 characters or fewer."),
  confirmUnlock: z.boolean().optional(),
});

async function loadAssignmentForPlayer(playerId: string, assignmentId: string) {
  const rows = await db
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
        eq(playerAssignments.playerId, playerId)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row || row.assignment.isExcludedByRescue) {
    return null;
  }
  return row;
}

async function getTopTierMaxAiClues(): Promise<number | null> {
  const tiers = await db
    .select({ maxAiAssistedClues: rewardTiers.maxAiAssistedClues })
    .from(rewardTiers)
    .where(eq(rewardTiers.isActive, true))
    .orderBy(asc(rewardTiers.priority))
    .limit(1);

  return tiers[0]?.maxAiAssistedClues ?? null;
}

export async function GET(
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
      "Please tap Start My Quest before viewing AI hints.",
      403
    );
  }

  const { assignmentId } = await context.params;
  if (!assignmentId) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Assignment ID is required.", 404);
  }

  const row = await loadAssignmentForPlayer(player.id, assignmentId);
  if (!row) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Question assignment not found.", 404);
  }

  const [allUsages, messageRows, topTierMaxAiClues] = await Promise.all([
    db
      .select()
      .from(aiHintUsages)
      .where(eq(aiHintUsages.playerId, player.id)),
    db
      .select({
        id: aiMessages.id,
        role: aiMessages.role,
        content: aiMessages.content,
        createdAt: aiMessages.createdAt,
      })
      .from(aiMessages)
      .where(
        and(
          eq(aiMessages.playerId, player.id),
          eq(aiMessages.questionId, row.question.id),
          eq(aiMessages.channel, "hint")
        )
      )
      .orderBy(asc(aiMessages.createdAt)),
    getTopTierMaxAiClues(),
  ]);

  const currentUsage = allUsages.find((u) => u.questionId === row.question.id);
  const questionUsedCount = currentUsage?.messageCount ?? 0;
  const playerUsedCount = allUsages.reduce((sum, u) => sum + u.messageCount, 0);
  const { remainingMessagesOnQuestion, remainingMessagesForPlayer } =
    computeRemainingHints(questionUsedCount, playerUsedCount);

  const messages: AiHintMessageDTO[] = messageRows.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt,
  }));

  return jsonOk<AiHintThreadDTO>({
    unlocked: Boolean(currentUsage),
    messages,
    remainingMessagesOnQuestion,
    remainingMessagesForPlayer,
    aiAssistedCluesCount: allUsages.length,
    topTierMaxAiClues,
  });
}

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

  if (session.status !== "active") {
    return jsonError(
      "SESSION_ENDED",
      "This session is not currently active.",
      403
    );
  }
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
      "Please tap Start My Quest before requesting AI hints.",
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
    return jsonError("RUN_ENDED", "Your quest run has already ended.", 403);
  }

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

  if (player.redeemedAt !== null) {
    return jsonError(
      "ALREADY_REDEEMED",
      "Your prize has already been claimed; hints are locked.",
      403
    );
  }

  const { assignmentId } = await context.params;
  if (!assignmentId) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Assignment ID is required.", 404);
  }

  const row = await loadAssignmentForPlayer(player.id, assignmentId);
  if (!row) {
    return jsonError("ASSIGNMENT_NOT_FOUND", "Question assignment not found.", 404);
  }

  const subs = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.playerId, player.id), eq(submissions.assignmentId, assignmentId)));
  const { isSolved } = buildPublicAssignmentSummary({
    row,
    subs,
    usedAiHint: false,
    scoringConfig: parseScoringConfig(session.scoringConfigJson),
  });
  if (isSolved) {
    return jsonError("QUESTION_SOLVED", "You already solved this one, so hints are off.", 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON request body.", 400);
  }

  const parsed = askHintBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid hint request.",
      400
    );
  }

  const { message, confirmUnlock } = parsed.data;

  const [allUsages, latestUserHintRows] = await Promise.all([
    db
      .select()
      .from(aiHintUsages)
      .where(eq(aiHintUsages.playerId, player.id)),
    db
      .select({ createdAt: aiMessages.createdAt })
      .from(aiMessages)
      .where(
        and(
          eq(aiMessages.playerId, player.id),
          eq(aiMessages.channel, "hint"),
          eq(aiMessages.role, "user")
        )
      )
      .orderBy(desc(aiMessages.createdAt))
      .limit(1),
  ]);

  const existingUsage = allUsages.find((u) => u.questionId === row.question.id);

  if (!existingUsage && confirmUnlock !== true) {
    return jsonError(
      "CONFIRMATION_REQUIRED",
      "Unlocking AI hints on this question applies the hint multiplier (0.85x) to this question's score. Confirm to continue.",
      409
    );
  }

  const cooldown = checkHintCooldown(latestUserHintRows[0]?.createdAt ?? null, now);
  if (!cooldown.allowed) {
    return jsonError(
      "COOLDOWN_ACTIVE",
      "Please wait a few seconds before sending another hint message.",
      429,
      cooldown.retryAfterMs
    );
  }

  const questionUsedCount = existingUsage?.messageCount ?? 0;
  if (questionUsedCount >= MAX_HINTS_PER_QUESTION) {
    return jsonError(
      "QUESTION_HINT_LIMIT_REACHED",
      `You have used all ${MAX_HINTS_PER_QUESTION} hint messages for this question.`,
      400
    );
  }

  const playerUsedCount = allUsages.reduce((sum, u) => sum + u.messageCount, 0);
  if (playerUsedCount >= MAX_HINTS_PER_PLAYER) {
    return jsonError(
      "PLAYER_HINT_LIMIT_REACHED",
      `You have reached the maximum of ${MAX_HINTS_PER_PLAYER} hint messages for this quest.`,
      400
    );
  }

  // Call Gemini BEFORE writing ai_hint_usages so a failed AI call never penalizes the player.
  let hintResult;
  try {
    hintResult = await requestAntiSpoilerHint({
      boothTitle: row.booth.title,
      courseCode: row.booth.courseCode,
      promptTitle: row.question.promptTitle,
      narrativeText: row.question.narrativeText,
      questionType: row.question.questionType,
      publicConfig: safeJsonObject(row.question.publicConfigJson),
      secretConfig: safeJsonObject(row.question.secretConfigJson),
      aiHintContext: row.question.aiHintContext,
      studentMessage: message,
      previousInteractionId: existingUsage?.lastInteractionId ?? null,
    });
  } catch {
    return jsonError(
      "AI_HINT_UNAVAILABLE",
      "The AI Hint Guide is temporarily busy. No hint penalty was applied—please try again in a moment.",
      503
    );
  }

  const userMsgId = nanoid(12);
  const assistantMsgId = nanoid(12);
  const savedAt = Date.now();

  await db.transaction(async (tx) => {
    if (existingUsage) {
      await tx
        .update(aiHintUsages)
        .set({
          messageCount: existingUsage.messageCount + 1,
          lastInteractionId: hintResult.interactionId ?? existingUsage.lastInteractionId,
        })
        .where(eq(aiHintUsages.id, existingUsage.id));
    } else {
      await tx.insert(aiHintUsages).values({
        id: nanoid(12),
        sessionId: session.id,
        playerId: player.id,
        questionId: row.question.id,
        lastInteractionId: hintResult.interactionId,
        messageCount: 1,
        unlockedAt: savedAt,
      });
    }

    await tx.insert(aiMessages).values([
      {
        id: userMsgId,
        sessionId: session.id,
        playerId: player.id,
        questionId: row.question.id,
        channel: "hint",
        role: "user",
        content: message,
        interactionId: hintResult.interactionId,
        latencyMs: null,
        createdAt: savedAt,
      },
      {
        id: assistantMsgId,
        sessionId: session.id,
        playerId: player.id,
        questionId: row.question.id,
        channel: "hint",
        role: "assistant",
        content: hintResult.reply,
        interactionId: hintResult.interactionId,
        latencyMs: hintResult.latencyMs,
        createdAt: savedAt + 1,
      },
    ]);

    await tx
      .update(players)
      .set({ lastSeenAt: savedAt })
      .where(eq(players.id, player.id));
  });

  const updatedMessages = await db
    .select({
      id: aiMessages.id,
      role: aiMessages.role,
      content: aiMessages.content,
      createdAt: aiMessages.createdAt,
    })
    .from(aiMessages)
    .where(
      and(
        eq(aiMessages.playerId, player.id),
        eq(aiMessages.questionId, row.question.id),
        eq(aiMessages.channel, "hint")
      )
    )
    .orderBy(asc(aiMessages.createdAt));

  const newAiAssistedCount = existingUsage ? allUsages.length : allUsages.length + 1;
  const { remainingMessagesOnQuestion, remainingMessagesForPlayer } =
    computeRemainingHints(questionUsedCount + 1, playerUsedCount + 1);

  return jsonOk<AskAiHintResponseDTO>({
    reply: hintResult.reply,
    messageId: assistantMsgId,
    unlocked: true,
    aiAssistedCluesCount: newAiAssistedCount,
    remainingMessagesOnQuestion,
    remainingMessagesForPlayer,
    messages: updatedMessages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    })),
  });
}
