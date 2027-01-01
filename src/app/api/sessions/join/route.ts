import { eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { booths, playerAssignments, players, questions, sessions } from "@/db/schema";
import { setPlayerAuthCookie } from "@/lib/auth/player-auth";
import { dealBoothAssignments } from "@/lib/game/assignment-dealer";
import { generatePlayerCode } from "@/lib/game/code-generator";
import { toPublicPlayerDTO, toPublicSessionDTO } from "@/lib/game/player-state";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { JoinSessionResponseDTO } from "@/types/api";

export const dynamic = "force-dynamic";

const joinBodySchema = z.object({
  joinCode: z
    .string()
    .trim()
    .min(1, "Session code is required")
    .max(16, "Session code is too long"),
  nickname: z
    .string()
    .trim()
    .min(2, "Nickname must be at least 2 characters")
    .max(24, "Nickname must be 24 characters or fewer"),
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON request body", 400);
  }

  const parsed = joinBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid join payload",
      400
    );
  }

  const normalizedJoinCode = parsed.data.joinCode.toUpperCase();
  const nickname = parsed.data.nickname;

  const sessionRows = await db
    .select()
    .from(sessions)
    .where(eq(sessions.joinCode, normalizedJoinCode))
    .limit(1);

  const session = sessionRows[0];
  if (!session) {
    return jsonError(
      "SESSION_NOT_FOUND",
      "Room code not found. Please check the room code on the big screen or volunteer card.",
      404
    );
  }

  if (session.status === "ended") {
    return jsonError(
      "SESSION_ENDED",
      "This session has already ended.",
      403
    );
  }

  if (session.status !== "active") {
    return jsonError(
      "SESSION_NOT_ACTIVE",
      "This session is not open for joining yet.",
      403
    );
  }

  const now = Date.now();
  const playerId = nanoid(12);
  const authToken = nanoid(32);
  const allocatedDurationMs = Math.max(1, session.playerDurationMinutes) * 60_000;

  const createdPlayer = await db.transaction(async (tx) => {
    const [existingPlayers, activeBooths, activeQuestions, countRows] = await Promise.all([
      tx
        .select({ playerCode: players.playerCode })
        .from(players)
        .where(eq(players.sessionId, session.id)),
      tx
        .select({
          id: booths.id,
          courseCode: booths.courseCode,
          sortOrder: booths.sortOrder,
          isActive: booths.isActive,
        })
        .from(booths)
        .where(eq(booths.isActive, true)),
      tx
        .select({
          id: questions.id,
          boothId: questions.boothId,
          isActive: questions.isActive,
        })
        .from(questions)
        .where(eq(questions.isActive, true)),
      tx
        .select({
          questionId: playerAssignments.questionId,
          count: sql<number>`count(*)`,
        })
        .from(playerAssignments)
        .where(eq(playerAssignments.sessionId, session.id))
        .groupBy(playerAssignments.questionId),
    ]);

    const existingCodes = new Set(existingPlayers.map((p) => p.playerCode));
    const playerCode = generatePlayerCode(existingCodes);

    const existingCounts = new Map<string, number>();
    for (const row of countRows) {
      existingCounts.set(row.questionId, Number(row.count));
    }

    const dealtAssignments = dealBoothAssignments({
      booths: activeBooths,
      questions: activeQuestions,
      existingAssignmentCountsByQuestionId: existingCounts,
      seedKey: `${session.id}:${playerId}`,
    });

    const insertedPlayers = await tx
      .insert(players)
      .values({
        id: playerId,
        sessionId: session.id,
        playerCode,
        nickname,
        authToken,
        reconnectToken: null,
        runStatus: "not_started",
        allocatedDurationMs,
        runStartedAt: null,
        runEndsAt: null,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: 0,
        finishedAt: null,
        inWaitingRoom: false,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now,
        lastSeenAt: now,
      })
      .returning();

    if (dealtAssignments.length > 0) {
      await tx.insert(playerAssignments).values(
        dealtAssignments.map((item) => ({
          id: nanoid(12),
          sessionId: session.id,
          playerId,
          boothId: item.boothId,
          questionId: item.questionId,
          displayOrder: item.displayOrder,
          isExcludedByRescue: item.isExcludedByRescue,
          createdAt: now,
        }))
      );
    }

    return insertedPlayers[0];
  });

  if (!createdPlayer) {
    return jsonError("JOIN_FAILED", "Unable to create player session", 500);
  }

  const response = jsonOk<JoinSessionResponseDTO>(
    {
      authToken,
      player: toPublicPlayerDTO(createdPlayer),
      session: toPublicSessionDTO(session),
    },
    { status: 201 }
  );

  setPlayerAuthCookie(response, authToken, request);
  return response;
}
