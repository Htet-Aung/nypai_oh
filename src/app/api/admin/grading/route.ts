import { desc, eq, inArray, or } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { booths, players, questions, sessions, submissions } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonOk } from "@/lib/utils/http";
import type { AdminGradingQueueItemDTO } from "@/types/api";
import type { GradingAuditDTO } from "@/types/question";
import {
  describeAnswer,
  describeQuestion,
  parseExplainableFeedback,
  safeParseJsonObject,
} from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const now = Date.now();
  const sessionId = (request.nextUrl.searchParams.get("sessionId") ?? "").trim();
  const filter = (request.nextUrl.searchParams.get("filter") ?? "needs_review").trim();

  const allSubs = sessionId && sessionId !== "all"
    ? await db
        .select()
        .from(submissions)
        .where(eq(submissions.sessionId, sessionId))
        .orderBy(desc(submissions.createdAt))
    : await db.select().from(submissions).orderBy(desc(submissions.createdAt));

  const filteredSubs =
    filter === "all"
      ? allSubs
      : allSubs.filter(
          (s) =>
            s.flagStatus === "player_flagged" ||
            s.flagStatus === "ai_low_confidence" ||
            s.gradingStatus === "pending_review"
        );

  if (filteredSubs.length === 0) {
    return jsonOk({ serverNow: now, items: [] as AdminGradingQueueItemDTO[] });
  }

  const sessionIds = Array.from(new Set(filteredSubs.map((s) => s.sessionId)));
  const playerIds = Array.from(new Set(filteredSubs.map((s) => s.playerId)));
  const boothIds = Array.from(new Set(filteredSubs.map((s) => s.boothId)));
  const questionIds = Array.from(new Set(filteredSubs.map((s) => s.questionId)));

  const [sessionRows, playerRows, boothRows, questionRows] = await Promise.all([
    db.select().from(sessions).where(inArray(sessions.id, sessionIds)),
    db
      .select({ id: players.id, playerCode: players.playerCode, nickname: players.nickname })
      .from(players)
      .where(inArray(players.id, playerIds)),
    db
      .select({ id: booths.id, courseCode: booths.courseCode, title: booths.title })
      .from(booths)
      .where(inArray(booths.id, boothIds)),
    db
      .select({
        id: questions.id,
        promptTitle: questions.promptTitle,
        narrativeText: questions.narrativeText,
        publicConfigJson: questions.publicConfigJson,
        questionType: questions.questionType,
        maxPoints: questions.maxPoints,
      })
      .from(questions)
      .where(inArray(questions.id, questionIds)),
  ]);

  const sessionMap = new Map(sessionRows.map((s) => [s.id, s]));
  const playerMap = new Map(playerRows.map((p) => [p.id, p]));
  const boothMap = new Map(boothRows.map((b) => [b.id, b]));
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  // Check if or/inArray imported cleanly; unused `or` warning avoided by removing if not used
  void or;

  const items: AdminGradingQueueItemDTO[] = filteredSubs.map((sub) => {
    const sessionRow = sessionMap.get(sub.sessionId);
    const playerRow = playerMap.get(sub.playerId);
    const boothRow = boothMap.get(sub.boothId);
    const questionRow = questionMap.get(sub.questionId);
    const auditObj = safeParseJsonObject(sub.gradingAuditJson);
    const publicConfig = safeParseJsonObject(questionRow?.publicConfigJson ?? "{}");
    const submittedPayload = safeParseJsonObject(sub.submittedPayloadJson);

    return {
      submissionId: sub.id,
      sessionId: sub.sessionId,
      sessionName: sessionRow?.name ?? sub.sessionId,
      playerId: sub.playerId,
      playerCode: playerRow?.playerCode ?? "????",
      playerNickname: playerRow?.nickname ?? "Unknown",
      assignmentId: sub.assignmentId,
      boothId: sub.boothId,
      courseCode: boothRow?.courseCode ?? "—",
      boothTitle: boothRow?.title ?? sub.boothId,
      questionId: sub.questionId,
      promptTitle: questionRow?.promptTitle ?? sub.questionId,
      questionText: describeQuestion(questionRow?.narrativeText ?? "", publicConfig),
      answerText: describeAnswer(publicConfig, submittedPayload),
      questionType: questionRow?.questionType ?? "open_text",
      maxPoints: questionRow?.maxPoints ?? 100,
      attemptNumber: sub.attemptNumber,
      submittedPayload,
      gradingStatus: sub.gradingStatus,
      flagStatus: sub.flagStatus,
      playerFlagReason: sub.playerFlagReason,
      qualityScore: sub.qualityScore,
      pointsAwarded: sub.pointsAwarded,
      hintMultiplierApplied: sub.hintMultiplierApplied,
      explainableFeedback: parseExplainableFeedback(sub.explainableFeedbackJson),
      gradingAudit: auditObj as unknown as GradingAuditDTO | Record<string, unknown>,
      adminOverridePoints: sub.adminOverridePoints,
      adminOverrideNote: sub.adminOverrideNote,
      createdAt: sub.createdAt,
    };
  });

  return jsonOk({
    serverNow: now,
    items,
  });
}
