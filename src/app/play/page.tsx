"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, Gamepad2, List, Map as MapIcon, RefreshCw, Trophy } from "lucide-react";
import {
  BoothListItem,
  isBoothPlayable,
  MAP_ROW_HEIGHT,
  NextStopCard,
  QuestMapNode,
  questMapPoints,
} from "@/components/player/BoothCard";
import { PreStartScreen } from "@/components/player/PreStartScreen";
import { StickyTimerBar } from "@/components/player/StickyTimerBar";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { QuestLink, useQuestNav } from "@/components/quest/QuestNav";
import { CenterState, rise } from "@/components/quest/QuestUi";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useQuestState } from "@/hooks/use-quest-state";

function MapPath({
  points,
  doneUpTo,
  height,
}: {
  points: Array<{ x: number; y: number }>;
  doneUpTo: boolean[];
  height: number;
}) {
  if (points.length < 2) return null;
  const segs = points.slice(1).map((p, i) => {
    const a = points[i];
    const midY = (a.y + p.y) / 2;
    return { d: `M ${a.x} ${a.y} C ${a.x} ${midY}, ${p.x} ${midY}, ${p.x} ${p.y}`, done: doneUpTo[i] && doneUpTo[i + 1] };
  });
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {segs.map((s, i) => (
        <path
          key={i}
          d={s.d}
          fill="none"
          stroke={s.done ? "#3ee0a1" : "rgba(160,185,255,0.35)"}
          strokeWidth={s.done ? 5 : 4}
          strokeLinecap="round"
          strokeDasharray={s.done ? undefined : "0.1 12"}
          vectorEffect="non-scaling-stroke"
          style={s.done ? { filter: "drop-shadow(0 0 6px rgba(62,224,161,0.7))" } : undefined}
        />
      ))}
    </svg>
  );
}

export default function PlayHubPage() {
  const router = useRouter();
  const nav = useQuestNav();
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
  const [boothView, setBoothView] = useState<"map" | "list">("map");

  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  useEffect(() => {
    if (!state) return;
    if (state.player.runStatus === "ended" || state.session.status === "ended") {
      nav("/play/summary", "drop", { replace: true });
    }
  }, [state, nav]);

  if (loading && !state) {
    return <CenterState icon="compass" title="Opening your quest…" loading />;
  }

  if (errorCode === "PLAYER_SUPERSEDED" || state?.player.runStatus === "superseded") {
    return (
      <CenterState
        icon="lock"
        title="You've got a new run"
        actions={
          <Link href="/" className="btn3d btn3d-gold w-full">
            Go to the join page
          </Link>
        }
      >
        A staff member set up a fresh run for you. Scan the new QR code or go back to the join page to carry on.
      </CenterState>
    );
  }

  if (!state) {
    return (
      <CenterState
        icon="cloud"
        title="Couldn't load your quest"
        actions={
          <>
            <button type="button" onClick={() => void refresh()} className="btn3d btn3d-gold w-full">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
              Try again
            </button>
            <Link href="/" className="btn3d btn3d-ghost w-full">
              Back to the join page
            </Link>
          </>
        }
      >
        {errorMessage ?? "Check your connection and try again."}
      </CenterState>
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
  // Booths not tried yet come first, then ones worth another go.
  const untriedIdx = assignments.findIndex((a) => isBoothPlayable(a) && a.attemptCount === 0);
  const firstUnsolvedIdx = untriedIdx >= 0 ? untriedIdx : assignments.findIndex(isBoothPlayable);
  const nextStop = firstUnsolvedIdx >= 0 ? assignments[firstUnsolvedIdx] : null;
  const points = questMapPoints(assignments.length);
  const doneFlags = assignments.map((a) => a.isSolved || a.isExcludedByRescue);
  const allDone = assignments.length > 0 && doneFlags.every(Boolean);
  const mapHeight = Math.max(1, assignments.length) * MAP_ROW_HEIGHT + 40;

  const nextTier = tierEvaluation.nextTier;
  const tierPct = nextTier && nextTier.minPoints > 0
    ? Math.min(100, Math.round((scoreBreakdown.totalPoints / nextTier.minPoints) * 100))
    : 100;

  const handleConfirmFinish = async () => {
    setFinishError(null);
    const res = await finishRun();
    if (!res.ok) {
      setFinishError(res.errorMessage ?? "Could not finish your run.");
      setFinishConfirmOpen(false);
      return;
    }
    setFinishConfirmOpen(false);
    nav("/play/summary", "drop");
  };

  return (
    <div className="pb-[max(env(safe-area-inset-bottom),28px)]">
      <StickyTimerBar
        runStatus={player.runStatus}
        remainingMs={liveRemainingMs}
        allocatedMs={scoreBreakdown.allocatedMs}
        playerCode={player.playerCode}
        totalPoints={scoreBreakdown.totalPoints}
        solvedCount={progress.solvedTotalCount}
        totalBooths={progress.totalActiveBooths}
        returnRoomLocation={session.returnRoomLocation}
        returnByAt={session.returnByAt}
      />

      <main className="mx-auto max-w-md space-y-5 px-4 pt-3">
        {activePartyGameSummary ? (
          <div className="dq-rise" style={rise(0)}>
            <QuestLink href="/play/party" kind="flip" className="clay flex items-center gap-3 p-3 pr-4">
              <ClayIcon name="flame" size={46} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-semibold text-ink">Party game is live!</p>
                <p className="truncate text-xs font-bold text-ink-muted">
                  {activePartyGameSummary.title} · Round {activePartyGameSummary.currentRoundNumber}
                </p>
              </div>
              <Gamepad2 className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
            </QuestLink>
          </div>
        ) : null}

        <section className="clay dq-rise p-4" style={rise(1)}>
          <div className="flex items-center gap-3">
            <ClayIcon name="trophy" size={54} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">
                {tierEvaluation.currentTier ? "Prize level" : "No prize level yet"}
              </p>
              <p className="truncate font-display text-lg font-semibold text-ink">
                {tierEvaluation.currentTier?.tierName ?? "Keep exploring!"}
              </p>
            </div>
          </div>
          {nextTier ? (
            <>
              <div className="track track-gold mt-3">
                <i style={{ width: `calc(${Math.max(tierPct, 5)}% - 4px)` }} />
              </div>
              <p className="mt-2 text-xs font-bold text-ink-soft">
                Next: <span className="text-ink">{nextTier.tierName}</span>
                {tierEvaluation.pointsNeededForNextTier ? (
                  <>
                    {" "}· <span className="dq-num text-gold">{tierEvaluation.pointsNeededForNextTier} pts</span> to go
                  </>
                ) : null}
                {tierEvaluation.cluesNeededForNextTier ? (
                  <>
                    {" "}· <span className="dq-num text-gold">{tierEvaluation.cluesNeededForNextTier}</span> more booth
                    {tierEvaluation.cluesNeededForNextTier > 1 ? "s" : ""}
                  </>
                ) : null}
              </p>
            </>
          ) : tierEvaluation.currentTier ? (
            <p className="mt-2 text-xs font-extrabold text-mint">Top prize level reached!</p>
          ) : null}
        </section>

        {nextStop ? (
          <div className="dq-rise" style={rise(2)}>
            <NextStopCard assignment={nextStop} index={firstUnsolvedIdx} />
          </div>
        ) : allDone ? (
          <section className="clay glow-mint dq-rise flex items-center gap-4 p-5" style={rise(2)}>
            <div className="dq-float"><ClayIcon name="crown" size={72} /></div>
            <div>
              <h2 className="text-xl font-semibold text-ink">Every booth cleared!</h2>
              <p className="mt-1 text-sm font-semibold text-ink-soft">Finish now to lock in your time bonus.</p>
            </div>
          </section>
        ) : null}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-semibold text-ink">Quest map</h2>
              <p className="text-xs font-bold text-ink-muted">Visit in any order</p>
            </div>
            <div
              role="group"
              aria-label="Booth layout"
              className="clay-inset inline-flex items-center gap-1 rounded-full p-1"
            >
              <button
                type="button"
                aria-pressed={boothView === "map"}
                onClick={() => setBoothView("map")}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                  boothView === "map"
                    ? "bg-gold text-[#3a2300] shadow-[0_3px_10px_-3px_rgba(255,207,63,0.65)]"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Map
              </button>
              <button
                type="button"
                aria-pressed={boothView === "list"}
                onClick={() => setBoothView("list")}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                  boothView === "list"
                    ? "bg-gold text-[#3a2300] shadow-[0_3px_10px_-3px_rgba(255,207,63,0.65)]"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
            </div>
          </div>

          {boothView === "map" ? (
            <div
              className="clay-inset relative overflow-hidden px-2"
              style={{ height: mapHeight }}
            >
              <MapPath points={points} doneUpTo={doneFlags} height={mapHeight} />
              {assignments.map((assignment, idx) => (
                <div key={assignment.assignmentId} className="dq-drop" style={rise(idx + 3)}>
                  <QuestMapNode
                    assignment={assignment}
                    index={idx}
                    isNext={idx === firstUnsolvedIdx}
                    style={{ left: `${points[idx].x}%`, top: points[idx].y - 43 } as CSSProperties}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map((assignment, idx) => (
                <div key={assignment.assignmentId} className="dq-rise" style={rise(idx + 1)}>
                  <BoothListItem
                    assignment={assignment}
                    index={idx}
                    isNext={idx === firstUnsolvedIdx}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {finishError ? (
          <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm font-bold text-[#ffd6df]">
            {finishError}
          </p>
        ) : null}

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => setFinishConfirmOpen(true)}
          className={`btn3d ${allDone ? "btn3d-gold btn-shine" : "btn3d-ghost"} w-full text-lg`}
        >
          {allDone ? <Trophy className="h-5 w-5" aria-hidden="true" /> : <Flag className="h-5 w-5" aria-hidden="true" />}
          {allDone ? "Finish & see my score" : "I'm done — finish early"}
        </button>
      </main>

      <ConfirmDialog
        open={finishConfirmOpen}
        icon="trophy"
        title="Finish your quest?"
        description="Your timer stops and you get your Prize Pass. You can't answer more booths after this."
        confirmLabel="Yes, finish!"
        cancelLabel="Keep playing"
        loading={actionLoading}
        onConfirm={() => void handleConfirmFinish()}
        onCancel={() => setFinishConfirmOpen(false)}
      />
    </div>
  );
}
