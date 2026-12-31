"use client";

import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, List, Map as MapIcon, RefreshCw, Trophy } from "lucide-react";
import { GlassRim } from "@/components/player/GlassRim";
import { getBoothView, rememberBoothView, type BoothView } from "@/components/player/booth-view";
import { isBoothPlayable } from "@/components/player/BoothCard";
import { CardWarmUp } from "@/components/player/CardWarmUp";
import { CupUpgrade, useCupUpgrade } from "@/components/player/CupUpgrade";
import { MapIntro, useMapIntro } from "@/components/player/MapIntro";
import { NoticeFlipCard } from "@/components/player/NoticeFlipCard";
import { QuestForestMap } from "@/components/player/QuestForestMap";
import { QuestTrailList } from "@/components/player/QuestTrailList";
import { PrizeCup } from "@/components/player/PrizeCup";
import { PrizeProgress, RankTitle } from "@/components/player/PrizeProgress";
import { PreStartScreen } from "@/components/player/PreStartScreen";
import { StickyTimerBar } from "@/components/player/StickyTimerBar";
import { useQuestNotices } from "@/components/player/use-quest-notices";
import { useQuestNav } from "@/components/quest/QuestNav";
import { CenterState, rise } from "@/components/quest/QuestUi";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SegmentedToggle, type SegmentOption } from "@/components/ui/SegmentedToggle";
import { useQuestState } from "@/hooks/use-quest-state";

const VIEW_OPTIONS: [SegmentOption<BoothView>, SegmentOption<BoothView>] = [
  { value: "map", label: "Map", icon: MapIcon },
  { value: "list", label: "List", icon: List },
];
/** The view that isn't showing is prepared after the page has settled, so switching is instant. */
const PREPARE_VIEW_MS = 2500;
const VIEW_FADE_MS = 200;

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
  const [boothView, setBoothView] = useState<BoothView>(getBoothView);
  const chooseView = (view: BoothView) => {
    rememberBoothView(view);
    setBoothView(view);
  };
  // The switch reacts at once, even if the other view still has to be drawn for the first time.
  const shownView = useDeferredValue(boothView);
  const [hasBothViews, setHasBothViews] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setHasBothViews(true), PREPARE_VIEW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const hasView = (view: BoothView) => hasBothViews || shownView === view;
  // The hidden view goes to sleep once it has faded, so that work never delays the switch itself.
  const [awakeView, setAwakeView] = useState(shownView);
  useEffect(() => {
    const timer = window.setTimeout(() => setAwakeView(shownView), VIEW_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [shownView]);
  const viewProps = (view: BoothView) => ({
    className: `dq-view ${shownView === view ? "" : "dq-view-off"}`,
    inert: awakeView !== view && hasBothViews,
  });
  const intro = useMapIntro(state, shownView === "map");
  const cup = useCupUpgrade(state);
  const notices = useQuestNotices(state, liveRemainingMs, errorCode);
  const [isCardDemo, setIsCardDemo] = useState(false);
  const isWaiting = intro.isOpen || cup.change !== null;
  const [isFinishing, setIsFinishing] = useState(false);
  const isFinishingRef = useRef(false);
  const openSummary = useCallback(() => nav("/play/summary", "drop", { replace: true }), [nav]);

  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  useEffect(() => {
    // After "I'm done" the owl walks into the cabin first, and the map then opens the summary.
    if (!state || isFinishingRef.current) return;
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

  const { player, session, progress, assignments } = state;
  const { scoreBreakdown } = progress;
  // Booths not tried yet come first, then ones worth another go.
  const untriedIdx = assignments.findIndex((a) => isBoothPlayable(a) && a.attemptCount === 0);
  const firstUnsolvedIdx = untriedIdx >= 0 ? untriedIdx : assignments.findIndex(isBoothPlayable);
  const doneFlags = assignments.map((a) => a.isSolved || a.isExcludedByRescue);
  const allDone = assignments.length > 0 && doneFlags.every(Boolean);

  const handleConfirmFinish = async () => {
    isFinishingRef.current = true;
    const res = await finishRun();
    if (!res.ok) {
      isFinishingRef.current = false;
      setFinishConfirmOpen(false);
      notices.showError(res.errorMessage ?? "Could not finish your run.");
      return;
    }
    setFinishConfirmOpen(false);
    setBoothView("map");
    setHasBothViews(true);
    setIsFinishing(true);
  };

  return (
    // The map takes up the space that is left, which puts the finish button at the very bottom.
    <div className="flex min-h-dvh flex-col">
      <CardWarmUp />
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
        title={<RankTitle tier={cup.shownTier} />}
        showReturnInfo={false}
        showPausedBar={false}
      />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-2.5">
        {/* Lit band that fades into the dark header above and the dark panel below */}
        <div className="-mx-2.5 bg-[linear-gradient(180deg,#091028_0%,#1c3382_30%,#2442a0_50%,#1c3382_70%,#091028_100%)] px-2.5 py-2">
          <div data-intro="prize" className="dq-rise" style={rise(1)}>
            <NoticeFlipCard
              notices={notices}
              isHeld={isWaiting}
              isDemo={isCardDemo}
              front={
                <>
                  <PrizeCup points={scoreBreakdown.totalPoints} current={cup.shownTier} />
                  <PrizeProgress progress={progress} tiers={state.tiers} current={cup.shownTier} />
                </>
              }
            />
          </div>
        </div>

        {/* Same colour as the header, down to the bottom edge of the screen */}
        <div className="-mx-2.5 flex flex-1 flex-col gap-4 bg-[#091028] px-2.5 pb-[max(env(safe-area-inset-bottom),16px)] pt-2">
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 pl-2.5">
                <h2 className="flex items-baseline gap-2 whitespace-nowrap text-[27px] font-bold leading-none text-ink">
                  Quest map
                  <span className="dq-num text-[23px] text-gold" aria-label={`${progress.solvedTotalCount} of ${progress.totalActiveBooths} booths cleared`}>
                    {progress.solvedTotalCount}/{progress.totalActiveBooths}
                  </span>
                </h2>
                <p className="mt-1.5 text-[13px] font-bold leading-none text-ink-soft">Visit in any order</p>
              </div>
              <SegmentedToggle label="Booth layout" options={VIEW_OPTIONS} value={boothView} onChange={chooseView} />
            </div>

            {/* The glass around the map is 6px wide, which makes it as wide as everything else. */}
            <div className="relative isolate mx-1.5 min-h-[340px] flex-1">
              {hasView("map") ? (
                <div {...viewProps("map")}>
                  <QuestForestMap
                    assignments={assignments}
                    nextIdx={firstUnsolvedIdx}
                    isAllDone={allDone}
                    isFinishing={isFinishing}
                    isWaiting={isWaiting}
                    returnRoomLocation={session.returnRoomLocation}
                    returnByAt={session.returnByAt}
                    onArrive={openSummary}
                  />
                </div>
              ) : null}
              {hasView("list") ? (
                <div {...viewProps("list")}>
                  <QuestTrailList
                    assignments={assignments}
                    nextIdx={firstUnsolvedIdx}
                    isAllDone={allDone}
                    isShown={shownView === "list"}
                    isWaiting={isWaiting}
                    returnRoomLocation={session.returnRoomLocation}
                    returnByAt={session.returnByAt}
                  />
                </div>
              ) : null}
              <GlassRim isShown={shownView === "map"} />
            </div>
          </section>

          <button
            type="button"
            data-intro="finish"
            disabled={actionLoading || isFinishing}
            onClick={() => setFinishConfirmOpen(true)}
            className={`btn3d ${allDone ? "btn3d-gold btn-shine" : "btn3d-ghost"} w-full text-lg`}
          >
            {allDone ? <Trophy className="h-5 w-5" aria-hidden="true" /> : <Flag className="h-5 w-5" aria-hidden="true" />}
            {allDone ? "Finish & see my score" : "I'm done — finish early"}
          </button>
        </div>
      </main>

      {intro.isOpen ? (
        <MapIntro
          nickname={player.nickname}
          returnRoomLocation={session.returnRoomLocation}
          returnByAt={session.returnByAt}
          onFlipCard={setIsCardDemo}
          onClose={intro.close}
        />
      ) : null}

      {cup.change ? <CupUpgrade change={cup.change} state={state} onClose={cup.close} /> : null}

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
