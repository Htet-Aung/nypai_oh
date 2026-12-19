"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Gamepad2,
  MapPin,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { BoothCard } from "@/components/player/BoothCard";
import { PassportPageDivider } from "@/components/player/PassportChrome";
import { PreStartScreen } from "@/components/player/PreStartScreen";
import { StickyTimerBar } from "@/components/player/StickyTimerBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatClockTime, getTierBadgeClasses } from "@/components/ui/format";
import { useQuestState } from "@/hooks/use-quest-state";

export default function PlayHubPage() {
  const router = useRouter();
  const {
    state,
    loading,
    errorCode,
    errorMessage,
    liveRemainingMs,
    liveProjectedDurationMs,
    liveStartWarningLevel,
    actionLoading,
    startRun,
    finishRun,
    refresh,
  } = useQuestState();

  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  useEffect(() => {
    if (!state) return;
    if (state.player.runStatus === "ended" || state.session.status === "ended") {
      router.replace("/play/summary");
    }
  }, [state, router]);

  if (loading && !state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <RefreshCw className="h-6 w-6 animate-spin text-[#6b1426]" />
        <p className="text-sm font-medium text-[#6f615b]">
          Opening your quest passport...
        </p>
      </main>
    );
  }

  if (
    errorCode === "PLAYER_SUPERSEDED" ||
    state?.player.runStatus === "superseded"
  ) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border-2 border-[#d4a843] bg-[#fdfbf7] p-6 text-center shadow-xs">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#b45309]" />
          <h1 className="font-passport-display mt-3 text-xl font-bold text-[#1c1514]">
            Passport Replaced by Admin Rescue
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4a3e3a]">
            A facilitator provisioned a fresh rescue run for you. Please scan the new QR code or return to the join page to continue on your rescued run.
          </p>
          <Link
            href="/"
            className="passport-btn-primary mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-bold"
          >
            Go to Join / Reconnect Page
          </Link>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-6 text-center shadow-xs">
          <p className="font-passport-display text-base font-bold text-[#1c1514]">
            Could not load quest passport
          </p>
          <p className="mt-1 text-sm text-[#6f615b]">
            {errorMessage ?? "Please check your connection and try again."}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="passport-btn-primary min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              Retry
            </button>
            <Link
              href="/"
              className="flex min-h-11 w-full items-center justify-center rounded-xl border border-[#d8cbb8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c1514] hover:bg-[#f3ece0]"
            >
              Back to Join Page
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (state.player.runStatus === "not_started") {
    return (
      <PreStartScreen
        state={state}
        liveProjectedDurationMs={liveProjectedDurationMs}
        liveStartWarningLevel={liveStartWarningLevel}
        actionLoading={actionLoading}
        onStartRun={startRun}
      />
    );
  }

  const { player, session, progress, assignments, activePartyGameSummary } = state;
  const { tierEvaluation, scoreBreakdown } = progress;
  const firstUnsolvedIdx = assignments.findIndex(
    (a) => !a.isSolved && !a.isExcludedByRescue
  );

  const handleConfirmFinish = async () => {
    setFinishError(null);
    const res = await finishRun();
    if (!res.ok) {
      setFinishError(res.errorMessage ?? "Could not finish your run.");
      setFinishConfirmOpen(false);
      return;
    }
    setFinishConfirmOpen(false);
    router.push("/play/summary");
  };

  return (
    <div className="pb-10">
      <StickyTimerBar
        runStatus={player.runStatus}
        remainingMs={liveRemainingMs}
        playerCode={player.playerCode}
        totalPoints={scoreBreakdown.totalPoints}
      />

      <div className="border-b border-[#d4a843]/40 bg-[#2a0912] text-[#faf6f0]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2 text-xs">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#f2cf78]" />
            <span className="truncate">{session.returnRoomLocation}</span>
          </span>
          <span className="font-passport-mono shrink-0 font-bold text-[#f2cf78] tabular-nums">
            RETURN BY {formatClockTime(session.returnByAt)}
          </span>
        </div>
      </div>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {activePartyGameSummary ? (
          <Link
            href="/play/party"
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#d4a843] bg-[#fdf5e6] px-4 py-3 text-[#4a0c1b] shadow-xs hover:bg-[#f9ebd1]"
          >
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="h-5 w-5 shrink-0 text-[#6b1426]" />
              <div>
                <p className="text-sm font-bold">
                  Departure Lounge Live: {activePartyGameSummary.title}
                </p>
                <p className="text-xs text-[#6f615b]">
                  Round {activePartyGameSummary.currentRoundNumber} &bull; Join after finishing your quest
                </p>
              </div>
            </div>
          </Link>
        ) : null}

        <section className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-passport-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8c6b32]">
                VISA STAMPS COLLECTED
              </p>
              <p className="font-passport-display mt-0.5 text-lg font-extrabold text-[#1c1514] tabular-nums">
                {progress.solvedTotalCount} / {progress.totalActiveBooths} Stamped
              </p>
            </div>

            {tierEvaluation.currentTier ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${getTierBadgeClasses(tierEvaluation.currentTier.badgeColor)}`}
              >
                <Award className="h-3.5 w-3.5" />
                {tierEvaluation.currentTier.tierName}
              </span>
            ) : (
              <span className="rounded-full border border-[#e5dac7] bg-[#f3ece0] px-3 py-1 text-xs font-semibold text-[#6f615b]">
                No Tier Yet
              </span>
            )}
          </div>

          {assignments.length > 0 ? (
            <div
              className="mt-3 flex flex-wrap items-center gap-1.5"
              aria-label="Booth stamp progress"
            >
              {assignments.map((a) => {
                const dotClass = a.isSolved
                  ? "border-[#166534] bg-[#166534]"
                  : a.isExcludedByRescue
                    ? "border-[#d8cbb8] bg-[#e5dac7]"
                    : a.gradingStatus === "pending_review" ||
                        a.flagStatus === "player_flagged" ||
                        a.flagStatus === "ai_low_confidence"
                      ? "border-[#b45309] bg-[#f59e0b]"
                      : "border-[#c4b49a] bg-transparent";
                return (
                  <span
                    key={a.assignmentId}
                    title={a.courseCode}
                    className={`h-2.5 w-2.5 rounded-full border ${dotClass}`}
                  />
                );
              })}
            </div>
          ) : null}

          {tierEvaluation.nextTier ? (
            <p className="mt-2.5 text-xs text-[#6f615b]">
              Next tier{" "}
              <span className="font-bold text-[#1c1514]">
                {tierEvaluation.nextTier.tierName}
              </span>
              :{" "}
              {tierEvaluation.pointsNeededForNextTier &&
              tierEvaluation.pointsNeededForNextTier > 0 ? (
                <span className="font-semibold text-[#6b1426] tabular-nums">
                  {tierEvaluation.pointsNeededForNextTier} more pts
                </span>
              ) : null}
              {tierEvaluation.pointsNeededForNextTier &&
              tierEvaluation.pointsNeededForNextTier > 0 &&
              tierEvaluation.cluesNeededForNextTier &&
              tierEvaluation.cluesNeededForNextTier > 0
                ? " and "
                : null}
              {tierEvaluation.cluesNeededForNextTier &&
              tierEvaluation.cluesNeededForNextTier > 0 ? (
                <span className="font-semibold text-[#6b1426] tabular-nums">
                  {tierEvaluation.cluesNeededForNextTier} more booth
                  {tierEvaluation.cluesNeededForNextTier > 1 ? "s" : ""}
                </span>
              ) : null}
              .
            </p>
          ) : tierEvaluation.currentTier ? (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
              <Sparkles className="h-3.5 w-3.5" />
              Top reward tier unlocked!
            </p>
          ) : null}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="font-passport-mono text-xs font-bold uppercase tracking-[0.14em] text-[#6b1426]">
              YOUR SIT VISA PAGES
            </h1>
            <span className="text-xs text-[#6f615b]">Visit in any order</span>
          </div>

          <div className="space-y-3">
            {assignments.map((assignment, idx) => (
              <div key={assignment.assignmentId} className="space-y-3">
                {idx > 0 ? <PassportPageDivider pageNumber={idx + 1} /> : null}
                <BoothCard
                  assignment={assignment}
                  pageNumber={idx + 1}
                  highlightPrimary={idx === firstUnsolvedIdx}
                />
              </div>
            ))}
          </div>
        </section>

        {finishError ? (
          <div className="rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-4 py-3 text-sm font-medium text-[#8a1c30]">
            {finishError}
          </div>
        ) : null}

        <div className="pt-2">
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => setFinishConfirmOpen(true)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#6b1426] bg-[#fdfbf7] px-4 py-3 text-sm font-bold text-[#6b1426] shadow-xs transition-colors hover:bg-[#6b1426] hover:text-[#faf6f0] active:bg-[#4a0c1b] disabled:opacity-50"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>I&apos;m Done — Return Pass &amp; Waiting-Room Games</span>
          </button>
        </div>
      </main>

      <ConfirmDialog
        open={finishConfirmOpen}
        title="Finish your quest early?"
        description="This will stop your personal timer and open your Return Pass and Waiting-Room Party Games. You won't be able to submit more booth answers after finishing."
        confirmLabel="Yes, Finish Quest"
        cancelLabel="Keep Playing"
        tone="primary"
        loading={actionLoading}
        onConfirm={() => void handleConfirmFinish()}
        onCancel={() => setFinishConfirmOpen(false)}
      />
    </div>
  );
}
