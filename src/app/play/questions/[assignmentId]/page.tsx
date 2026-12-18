"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  MapPin,
  PauseCircle,
  RefreshCw,
} from "lucide-react";
import { AiHintDrawer } from "@/components/player/AiHintDrawer";
import { ExplainableScoreCard } from "@/components/player/ExplainableScoreCard";
import { StickyTimerBar } from "@/components/player/StickyTimerBar";
import { useQuestState } from "@/hooks/use-quest-state";
import { playerFetch } from "@/lib/auth/player-client";
import { getQuestionViewComponent } from "@/modules/questions/registry";
import type {
  PublicAssignmentDetailDTO,
  SubmitQuestionResponseDTO,
} from "@/types/api";

export default function QuestionDetailPage() {
  const params = useParams<{ assignmentId: string }>();
  const assignmentId = params?.assignmentId ?? "";
  const router = useRouter();

  const {
    state: questState,
    loading: questLoading,
    errorCode: questErrorCode,
    liveRemainingMs,
    refresh: refreshQuest,
  } = useQuestState();

  const [detail, setDetail] = useState<PublicAssignmentDetailDTO | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    if (!assignmentId) return;
    const res = await playerFetch<PublicAssignmentDetailDTO>(
      `/api/questions/${assignmentId}`
    );
    if (!res.ok) {
      if (res.error.code === "UNAUTHORIZED") {
        router.replace("/");
        return;
      }
      if (res.error.code === "RUN_NOT_STARTED") {
        router.replace("/play");
        return;
      }
      setDetailError(res.error.message);
      setLoadingDetail(false);
      return;
    }
    setDetail(res.data);
    setDetailError(null);
    setLoadingDetail(false);
  }, [assignmentId, router]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (!questLoading && questErrorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [questLoading, questErrorCode, router]);

  const handleSubmit = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await playerFetch<SubmitQuestionResponseDTO>(
        `/api/questions/${assignmentId}/submit`,
        {
          method: "POST",
          body: JSON.stringify({ payload }),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          cooldownUntilMs: res.error.retryAfterMs
            ? Date.now() + res.error.retryAfterMs
            : null,
          errorMessage: res.error.message,
        };
      }

      // Refresh both detail and quest state so points & feedback stay in sync
      await Promise.all([fetchDetail(), refreshQuest()]);

      return {
        ok: true,
        isCorrect: res.data.isCorrect,
        gradingStatus: res.data.gradingStatus,
        qualityScore: res.data.qualityScore,
        pointsAwarded: res.data.pointsAwarded,
        explainableFeedback: res.data.explainableFeedback,
        cooldownUntilMs: res.data.cooldownUntilMs,
      };
    },
    [assignmentId, fetchDetail, refreshQuest]
  );

  if (loadingDetail && !detail) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 py-12">
        <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-600">
          Loading booth challenge...
        </p>
      </main>
    );
  }

  if (detailError || !detail) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
          <p className="mt-2 text-base font-bold text-slate-950">
            Challenge Unavailable
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {detailError ?? "Could not load this booth challenge."}
          </p>
          <Link
            href="/play"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Back to Quest Hub
          </Link>
        </div>
      </main>
    );
  }

  const player = questState?.player;
  const isPaused = player?.runStatus === "paused";
  const isExpired =
    player?.runStatus === "ended" ||
    questState?.session.status === "ended" ||
    (player?.runStatus === "running" && liveRemainingMs <= 0);
  const isRedeemed = player?.redeemedAt !== null && player?.redeemedAt !== undefined;

  const QuestionView = getQuestionViewComponent(detail.questionType);

  return (
    <div className="pb-12">
      {questState ? (
        <StickyTimerBar
          runStatus={questState.player.runStatus}
          remainingMs={liveRemainingMs}
          playerCode={questState.player.playerCode}
          totalPoints={questState.progress.scoreBreakdown.totalPoints}
        />
      ) : null}

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {/* Back Nav */}
        <Link
          href="/play"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-200/60 hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Booths</span>
        </Link>

        {/* Paused / Expired Notice */}
        {isPaused ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
            <PauseCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <span>Your timer is paused by an admin. Submissions are temporarily locked.</span>
          </div>
        ) : isExpired ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
            <span>Time is up!</span>
            <Link
              href="/play/summary"
              className="underline decoration-rose-400 underline-offset-2"
            >
              View Return Pass
            </Link>
          </div>
        ) : null}

        {/* Booth & Prompt Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                {detail.courseCode}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {detail.courseName}
              </span>
            </div>
            <span className="text-xs font-extrabold text-indigo-700 tabular-nums">
              Up to {detail.maxPoints} pts
            </span>
          </div>

          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950">
              {detail.promptTitle}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                {detail.boothTitle} &bull; {detail.locationHint}
              </span>
            </p>
          </div>

          <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
            {detail.narrativeText}
          </p>

          {detail.imageUrl ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={detail.imageUrl}
                alt={detail.promptTitle}
                className="h-auto w-full object-cover"
              />
            </div>
          ) : null}
        </section>

        {/* Pluggable Question Renderer */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          {QuestionView ? (
            <QuestionView
              assignmentId={detail.assignmentId}
              questionId={detail.questionId}
              boothId={detail.boothId}
              courseCode={detail.courseCode}
              publicConfig={detail.publicConfig}
              isSolved={detail.isSolved}
              isExpired={Boolean(isExpired)}
              isPaused={Boolean(isPaused)}
              isRedeemed={Boolean(isRedeemed)}
              cooldownUntilMs={detail.cooldownUntilMs}
              lastSubmittedPayload={detail.latestSubmittedPayload}
              explainableFeedback={detail.explainableFeedback}
              onSubmit={handleSubmit}
            />
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              Unsupported question type: {detail.questionType}
            </div>
          )}
        </section>

        {/* Explainable Score Card */}
        {detail.explainableFeedback ? (
          <ExplainableScoreCard
            assignmentId={detail.assignmentId}
            submissionId={detail.latestSubmissionId}
            feedback={detail.explainableFeedback}
            flagStatus={detail.flagStatus}
            playerFlagReason={detail.playerFlagReason}
            onFlagged={() => {
              void fetchDetail();
            }}
          />
        ) : null}

        {/* AI Hint Drawer (Track D component, mounted as-is) */}
        <AiHintDrawer
          assignmentId={detail.assignmentId}
          courseCode={detail.courseCode}
          boothTitle={detail.boothTitle}
          usedAiHintInitial={detail.usedAiHint}
          disabled={Boolean(isExpired || isPaused || isRedeemed)}
          onHintUnlocked={() => {
            void refreshQuest();
            void fetchDetail();
          }}
        />
      </main>
    </div>
  );
}
