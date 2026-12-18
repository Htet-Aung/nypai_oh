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

  // Redirect on UNAUTHORIZED
  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  // Auto-route to /play/summary when run or session has ended
  useEffect(() => {
    if (!state) return;
    if (state.player.runStatus === "ended" || state.session.status === "ended") {
      router.replace("/play/summary");
    }
  }, [state, router]);

  if (loading && !state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-600">
          Loading your quest...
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
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-center shadow-xs">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-3 text-xl font-bold text-slate-950">
            Session Replaced by Admin Rescue
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            A facilitator provisioned a fresh rescue run for you. Please scan the new QR code or return to the join page to continue on your rescued run.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800"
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
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <p className="text-base font-bold text-slate-950">
            Could not load quest state
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {errorMessage ?? "Please check your connection and try again."}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Retry
            </button>
            <Link
              href="/"
              className="flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to Join Page
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // P2: Pre-Start Ready Screen (clues completely hidden)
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

  // P3: Active Quest Hub (running or paused)
  const { player, session, progress, assignments, activePartyGameSummary } = state;
  const { tierEvaluation, scoreBreakdown } = progress;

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

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {/* Return Room Reminder Strip */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-2.5 text-xs text-white">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="truncate">{session.returnRoomLocation}</span>
          </span>
          <span className="shrink-0 font-bold text-amber-300 tabular-nums">
            Return by {formatClockTime(session.returnByAt)}
          </span>
        </div>

        {/* Active Waiting-Room Party Banner */}
        {activePartyGameSummary ? (
          <Link
            href="/play/party"
            className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-300 bg-indigo-50 px-4 py-3 text-indigo-950 hover:bg-indigo-100/80"
          >
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <p className="text-sm font-bold">
                  Waiting-Room Game Live: {activePartyGameSummary.title}
                </p>
                <p className="text-xs text-indigo-800">
                  Round {activePartyGameSummary.currentRoundNumber} &bull; Join after finishing your quest
                </p>
              </div>
            </div>
          </Link>
        ) : null}

        {/* Progress & Tier Strip */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Booth Progress
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-950 tabular-nums">
                {progress.solvedTotalCount} / {progress.totalActiveBooths} Solved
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
              <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                No Tier Yet
              </span>
            )}
          </div>

          {tierEvaluation.nextTier ? (
            <p className="mt-2 text-xs text-slate-600">
              Next tier{" "}
              <span className="font-bold text-slate-900">
                {tierEvaluation.nextTier.tierName}
              </span>
              :{" "}
              {tierEvaluation.pointsNeededForNextTier &&
              tierEvaluation.pointsNeededForNextTier > 0 ? (
                <span className="font-semibold tabular-nums">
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
                <span className="font-semibold tabular-nums">
                  {tierEvaluation.cluesNeededForNextTier} more booth
                  {tierEvaluation.cluesNeededForNextTier > 1 ? "s" : ""}
                </span>
              ) : null}
              .
            </p>
          ) : tierEvaluation.currentTier ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              Top reward tier unlocked!
            </p>
          ) : null}
        </section>

        {/* Assigned Booth Cards */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Your SIT Booths
            </h1>
            <span className="text-xs text-slate-500">
              Visit in any order
            </span>
          </div>

          <div className="space-y-3">
            {assignments.map((assignment) => (
              <BoothCard key={assignment.assignmentId} assignment={assignment} />
            ))}
          </div>
        </section>

        {finishError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {finishError}
          </div>
        ) : null}

        {/* Finish Run CTA */}
        <div className="pt-2">
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => setFinishConfirmOpen(true)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-4 py-3 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-slate-900 hover:text-white active:bg-slate-800 disabled:opacity-50"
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
