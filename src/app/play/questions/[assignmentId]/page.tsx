"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useParams, useRouter } from "next/navigation";
import { MapPin, PauseCircle, TimerOff } from "lucide-react";
import { getBoothView } from "@/components/player/booth-view";
import { AiHintDrawer } from "@/components/player/AiHintDrawer";
import { getQuestionTypeLabel } from "@/components/player/BoothCard";
import { ExplainableScoreCard } from "@/components/player/ExplainableScoreCard";
import { StickyTimerBar } from "@/components/player/StickyTimerBar";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { QuestLink, rememberLastBooth } from "@/components/quest/QuestNav";
import { CenterState, Confetti, Notice, rise } from "@/components/quest/QuestUi";
import { useQuestState } from "@/hooks/use-quest-state";
import { playerFetch } from "@/lib/auth/player-client";
import { computeAttemptMultiplier, computeHintMultiplier } from "@/lib/game/scoring-engine";
import { getQuestionViewComponent } from "@/modules/questions/registry";
import type {
  PublicAssignmentDetailDTO,
  SubmitQuestionResponseDTO,
} from "@/types/api";
import { DEFAULT_SCORING_CONFIG } from "@/types/question";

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

  // Zooming only makes sense when the map is what comes next.
  const [backKind] = useState(() => (getBoothView() === "list" ? ("fade" as const) : ("back" as const)));

  const [detail, setDetail] = useState<PublicAssignmentDetailDTO | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const wasSolvedRef = useRef<boolean | null>(null);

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

  // The map zooms back out from this booth.
  useEffect(() => {
    if (assignmentId) rememberLastBooth(assignmentId);
  }, [assignmentId]);

  // Burst of confetti the moment this booth flips to solved.
  useEffect(() => {
    if (!detail) return;
    if (wasSolvedRef.current === false && detail.isSolved) {
      setCelebrate(true);
      const id = window.setTimeout(() => setCelebrate(false), 2600);
      wasSolvedRef.current = true;
      return () => window.clearTimeout(id);
    }
    wasSolvedRef.current = detail.isSolved;
  }, [detail]);

  useEffect(() => {
    if (!questLoading && questErrorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [questLoading, questErrorCode, router]);

  const isWrittenAnswer = detail?.questionType === "open_text";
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

      const refreshing = Promise.all([fetchDetail(), refreshQuest()]);
      if (isWrittenAnswer) {
        await refreshing;
      } else {
        // The reply already holds the result, so show it now and let the rest catch up.
        const result = res.data;
        setDetail((current) =>
          current
            ? {
                ...current,
                isSolved: current.isSolved || result.isCorrect,
                cooldownUntilMs: result.cooldownUntilMs,
                latestSubmittedPayload: payload,
              }
            : current
        );
      }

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
    [assignmentId, isWrittenAnswer, fetchDetail, refreshQuest]
  );

  if (loadingDetail && !detail) {
    // Coming from the map, keep the booth's character on screen while its question loads.
    const booth = questState?.assignments.find((a) => a.assignmentId === assignmentId);
    if (booth) {
      return (
        <div role="status" aria-label="Opening the booth" className="flex justify-center pt-[108px]">
          <ClayIcon name={getBoothTheme(booth.courseCode).icon} size={124} />
        </div>
      );
    }
    return <CenterState icon="compass" title="Opening the booth…" loading />;
  }

  if (detailError || !detail) {
    return (
      <CenterState
        icon="lock"
        title="Can't open this booth"
        actions={
          <QuestLink href="/play" kind={backKind} className="btn3d btn3d-gold w-full">
            Back to quest map
          </QuestLink>
        }
      >
        {detailError ?? "We couldn't load this challenge."}
      </CenterState>
    );
  }

  const player = questState?.player;
  const isPaused = player?.runStatus === "paused";
  const isExpired =
    player?.runStatus === "ended" ||
    questState?.session.status === "ended" ||
    (player?.runStatus === "running" && liveRemainingMs <= 0);
  const isRedeemed = player?.redeemedAt !== null && player?.redeemedAt !== undefined;

  const scoringConfig = questState?.session.scoringConfig ?? DEFAULT_SCORING_CONFIG;
  const isWritten = detail.questionType === "open_text";
  const passPct = Math.round(scoringConfig.passQualityThreshold * 100);
  const nextTryMultiplier = computeAttemptMultiplier(detail.attemptCount + 1, scoringConfig);
  const nextTryPoints = Math.round(
    detail.maxPoints * nextTryMultiplier * computeHintMultiplier(detail.usedAiHint ? 1 : 0, scoringConfig)
  );
  const askedInline = detail.publicConfig.question ?? detail.publicConfig.prompt;
  const questionText = [detail.narrativeText, askedInline]
    .filter((s): s is string => typeof s === "string" && s.length > 0)
    .join("\n\n");

  const QuestionView = getQuestionViewComponent(detail.questionType);
  const theme = getBoothTheme(detail.courseCode);

  return (
    <div className="relative pb-[max(env(safe-area-inset-bottom),28px)]">
      {questState ? (
        <StickyTimerBar
          runStatus={questState.player.runStatus}
          remainingMs={liveRemainingMs}
          allocatedMs={questState.progress.scoreBreakdown.allocatedMs}
          playerCode={questState.player.playerCode}
          totalPoints={questState.progress.scoreBreakdown.totalPoints}
          solvedCount={questState.progress.solvedTotalCount}
          totalBooths={questState.progress.totalActiveBooths}
          returnRoomLocation={questState.session.returnRoomLocation}
          returnByAt={questState.session.returnByAt}
          backHref="/play"
          backKind={backKind}
        />
      ) : null}

      {celebrate ? <Confetti /> : null}

      <main className="mx-auto max-w-md space-y-4 px-4 pt-2">
        <section className="relative flex flex-col items-center pt-2 text-center">
          <div
            aria-hidden="true"
            className="absolute top-2 h-36 w-36 rounded-full blur-3xl"
            style={{ background: theme.glow }}
          />
          <div className="relative">
            <div className="dq-float" style={{ "--fd": "4.2s", "--r": "-4deg" } as CSSProperties}>
              <ClayIcon name={theme.icon} size={124} />
            </div>
          </div>
          <div className="dq-rise mt-1 flex flex-wrap items-center justify-center gap-1.5" style={rise(1)}>
            <span className="pill" style={{ color: theme.accent }}>
              {detail.courseCode} · {theme.tagline}
            </span>
            <span className="pill">{getQuestionTypeLabel(detail.questionType)}</span>
            <span className="pill">
              <ClayIcon name="star" size={16} />
              <span className="text-gold">up to {detail.maxPoints}</span>
            </span>
          </div>
          <h1 className="dq-rise mt-3 text-[28px] font-bold leading-tight text-ink" style={rise(2)}>
            {detail.promptTitle}
          </h1>
          <p className="dq-rise mt-1.5 flex items-start justify-center gap-1.5 text-xs font-bold text-ink-soft" style={rise(3)}>
            <MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
            <span>{detail.locationHint}</span>
          </p>
        </section>

        {isPaused ? (
          <Notice tone="warn" icon={PauseCircle} title="Staff paused your timer">
            Answers are locked until it starts again.
          </Notice>
        ) : isExpired ? (
          <Notice tone="danger" icon={TimerOff} title="Time's up!">
            <QuestLink href="/play/summary" kind="drop" className="font-extrabold text-gold underline underline-offset-4">
              View my Prize Pass
            </QuestLink>
          </Notice>
        ) : null}

        <section className="dq-rise flex items-end gap-2" style={rise(4)} aria-label="Clue">
          <div className="shrink-0">
            <ClayIcon name="owl" size={48} />
          </div>
          <div className="bubble-guide px-4 py-3.5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-royal-deep">Your clue</p>
            <p className="mt-1 whitespace-pre-line text-[15px] font-semibold leading-relaxed">{detail.narrativeText}</p>
          </div>
        </section>

        {detail.imageUrl ? (
          <div className="clay dq-rise overflow-hidden p-2" style={rise(5)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={detail.imageUrl} alt={detail.promptTitle} className="h-auto w-full rounded-[20px] object-cover" />
          </div>
        ) : null}

        <section className={`clay dq-rise p-5 ${detail.isSolved ? "glow-mint" : ""}`} style={rise(5)}>
          {!detail.isSolved ? (
            <p className="mb-4 text-xs font-bold text-ink-soft">
              {isWritten ? (
                <>
                  Score <span className="text-gold">{passPct}% or more</span> to clear this booth. Below that, you keep
                  the points but it won&apos;t count as done.
                </>
              ) : (
                <>
                  Try {detail.attemptCount + 1}: worth <span className="text-gold">{nextTryPoints} points</span>. Each
                  wrong answer lowers this, so check the booth before you guess.
                </>
              )}
            </p>
          ) : null}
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
              attemptsLeft={detail.attemptsLeft}
              lastSubmittedPayload={detail.latestSubmittedPayload}
              explainableFeedback={detail.explainableFeedback}
              onSubmit={handleSubmit}
            />
          ) : (
            <Notice tone="danger">This question type isn&apos;t supported yet: {detail.questionType}</Notice>
          )}
        </section>

        {detail.explainableFeedback ? (
          <ExplainableScoreCard
            key={detail.latestSubmissionId ?? "none"}
            assignmentId={detail.assignmentId}
            submissionId={detail.latestSubmissionId}
            questionTitle={detail.promptTitle}
            questionText={questionText}
            isSolved={detail.isSolved}
            attemptsLeft={detail.attemptsLeft}
            passPct={passPct}
            feedback={detail.explainableFeedback}
            flagStatus={detail.flagStatus}
            playerFlagReason={detail.playerFlagReason}
            onFlagged={() => {
              void fetchDetail();
            }}
          />
        ) : null}

        <div className="dq-rise" style={rise(6)}>
          <AiHintDrawer
            assignmentId={detail.assignmentId}
            courseCode={detail.courseCode}
            boothTitle={detail.boothTitle}
            usedAiHintInitial={detail.usedAiHint}
            disabled={Boolean(isExpired || isPaused || isRedeemed)}
            isSolved={detail.isSolved}
            onHintUnlocked={() => {
              void refreshQuest();
              void fetchDetail();
            }}
          />
        </div>

        {detail.isSolved ? (
          <QuestLink href="/play" kind={backKind} className="btn3d btn3d-gold btn-shine w-full text-lg">
            Back to quest map
          </QuestLink>
        ) : null}
      </main>
    </div>
  );
}
