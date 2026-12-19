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
        <RefreshCw className="h-6 w-6 animate-spin text-[#6b1426]" />
        <p className="text-sm font-medium text-[#6f615b]">
          Opening booth visa dossier...
        </p>
      </main>
    );
  }

  if (detailError || !detail) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-6 text-center shadow-xs">
          <AlertCircle className="mx-auto h-8 w-8 text-[#b02a37]" />
          <p className="font-passport-display mt-2 text-base font-bold text-[#1c1514]">
            Challenge Unavailable
          </p>
          <p className="mt-1 text-sm text-[#6f615b]">
            {detailError ?? "Could not load this booth challenge."}
          </p>
          <Link
            href="/play"
            className="passport-btn-primary mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            Back to Quest Passport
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
        <Link
          href="/play"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-[#6b1426] hover:bg-[#f3ece0]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Passport Pages</span>
        </Link>

        {isPaused ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-4 py-3 text-sm font-semibold text-[#6b4407]">
            <PauseCircle className="h-5 w-5 shrink-0 text-[#b45309]" />
            <span>Your timer is paused by an admin. Submissions are temporarily locked.</span>
          </div>
        ) : isExpired ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-4 py-3 text-sm font-semibold text-[#8a1c30]">
            <span>Time is up!</span>
            <Link
              href="/play/summary"
              className="underline decoration-[#b02a37] underline-offset-2"
            >
              View Return Pass
            </Link>
          </div>
        ) : null}

        <section className="space-y-3 rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-passport-mono rounded-md bg-[#6b1426]/10 px-2.5 py-0.5 text-xs font-bold text-[#6b1426]">
                {detail.courseCode}
              </span>
              <span className="text-xs font-medium text-[#6f615b]">
                {detail.courseName}
              </span>
            </div>
            <span className="font-passport-mono text-xs font-extrabold text-[#6b1426] tabular-nums">
              UP TO {detail.maxPoints} PTS
            </span>
          </div>

          <div>
            <h1 className="font-passport-display text-xl font-extrabold tracking-tight text-[#1c1514]">
              {detail.promptTitle}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6f615b]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8c6b32]" />
              <span>
                {detail.boothTitle} &bull; {detail.locationHint}
              </span>
            </p>
          </div>

          <p className="whitespace-pre-line text-sm leading-relaxed text-[#3a2f2b]">
            {detail.narrativeText}
          </p>

          {detail.imageUrl ? (
            <div className="overflow-hidden rounded-xl border border-[#e5dac7] bg-[#f3ece0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={detail.imageUrl}
                alt={detail.promptTitle}
                className="h-auto w-full object-cover"
              />
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-5 shadow-xs">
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
            <div className="rounded-xl border border-[#e3b5bc] bg-[#fff5f6] p-4 text-sm text-[#8a1c30]">
              Unsupported question type: {detail.questionType}
            </div>
          )}
        </section>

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
