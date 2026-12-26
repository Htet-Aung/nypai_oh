"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { getNextTier, getRank } from "@/components/player/PrizeProgress";
import { Confetti } from "@/components/quest/QuestUi";
import { ScoreCup } from "@/components/quest/ScoreCup";
import type { QuestStateDTO, RewardTierDTO } from "@/types/api";

const CUP_KEY = "dq_cup_seen";
/** When the old cup bursts into the new one. Matches the delays in quest-theme.css. */
const SWAP_MS = 1650;
const STAYS_MS = 4600;
/** Taps before this were meant for the page, which was still on screen. */
const IGNORE_TAPS_MS = 750;
const FLY_MS = 460;
const CUP_SIZE = 210;

/** The best cup this player has already been shown. */
interface SeenCup {
  playerId: string;
  /** -1 for no cup yet */
  priority: number;
  badgeColor: RewardTierDTO["badgeColor"] | "";
}

/** Covers phones that block storage, for as long as the app stays open. */
let seenInMemory: SeenCup | null = null;

function readSeenCup(playerId: string): SeenCup | null {
  let seen = seenInMemory;
  try {
    const raw = window.localStorage.getItem(CUP_KEY);
    if (raw) seen = JSON.parse(raw) as SeenCup;
  } catch {
    // Use what is in memory.
  }
  return seen?.playerId === playerId ? seen : null;
}

function rememberCup(cup: SeenCup) {
  seenInMemory = cup;
  try {
    window.localStorage.setItem(CUP_KEY, JSON.stringify(cup));
  } catch {
    // Remembered in memory instead.
  }
}

export interface CupChange {
  /** The rank before, or null if there was none */
  from: RewardTierDTO | null;
  to: RewardTierDTO;
}

/** Set when the player has earned a better cup since they last looked at the map. */
export function useCupUpgrade(state: QuestStateDTO | null) {
  const [change, setChange] = useState<CupChange | null>(null);
  const playerId = state?.player.runStatus === "running" ? state.player.id : undefined;
  const tier = state?.progress.tierEvaluation.currentTier ?? null;
  const priority = tier?.priority ?? -1;
  const badgeColor = tier?.badgeColor ?? "";

  // Before the page is painted, so the new cup never shows ahead of its animation
  useLayoutEffect(() => {
    if (!playerId) return;
    const seen = readSeenCup(playerId);
    // The first look only takes note, so opening the quest on another phone doesn't celebrate again.
    // Two tiers can share a cup, and a cup that was lost and won back is old news.
    if (!seen || (priority > seen.priority && badgeColor === seen.badgeColor)) {
      rememberCup({ playerId, priority, badgeColor });
    } else if (tier && priority > seen.priority) {
      const from = seen.badgeColor ? { ...tier, badgeColor: seen.badgeColor, priority: seen.priority } : null;
      setChange({ from, to: tier });
    }
    // The tier is a new object on every refresh; its priority and colour say whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, priority, badgeColor]);

  const close = useCallback(() => {
    if (playerId) rememberCup({ playerId, priority, badgeColor });
    setChange(null);
  }, [playerId, priority, badgeColor]);

  return {
    change,
    /** What the page should show: the old rank until the new cup has landed. */
    shownTier: change ? change.from : tier,
    close,
  };
}

/**
 * The old cup shakes, bursts into the new one, and that flies to its place on the page. Closes by
 * itself or with a tap anywhere, since the player's timer keeps running.
 */
export function CupUpgrade({ change, state, onClose }: { change: CupChange; state: QuestStateDTO; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cupRef = useRef<HTMLDivElement | null>(null);
  const isLeavingRef = useRef(false);
  const canTapRef = useRef(false);
  const [hasSwapped, setHasSwapped] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const rank = getRank(change.to);
  const oldTone = change.from ? getRank(change.from).tone : "empty";
  const points = state.progress.scoreBreakdown.totalPoints;
  const next = getNextTier(state.progress, state.tiers);

  const leave = useCallback(() => {
    if (isLeavingRef.current) return;
    isLeavingRef.current = true;
    const cup = cupRef.current;
    const home = document.querySelector<HTMLElement>("[data-score-cup]");
    if (!cup || !home || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    setHasSwapped(true);
    setIsLeaving(true);
    const from = cup.getBoundingClientRect();
    const to = home.getBoundingClientRect();
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top + to.height / 2 - from.top - from.height / 2;
    // Only one of the two cups shows while it flies.
    home.style.visibility = "hidden";
    const flight = cup.animate(
      [{ transform: "none" }, { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width})` }],
      { duration: FLY_MS, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }
    );
    flight.onfinish = () => {
      // The page switches to the new rank in the same frame as the flying cup lands on it.
      flushSync(onClose);
      for (const part of document.querySelectorAll("[data-score-cup], [data-rank-title]")) {
        part.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], {
          duration: 380,
          easing: "ease-out",
        });
      }
    };
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      const home = document.querySelector<HTMLElement>("[data-score-cup]");
      if (home) home.style.visibility = "";
    };
  }, []);

  useEffect(() => {
    const tappable = window.setTimeout(() => {
      canTapRef.current = true;
    }, IGNORE_TAPS_MS);
    const swap = window.setTimeout(() => setHasSwapped(true), SWAP_MS);
    const end = window.setTimeout(leave, STAYS_MS);
    return () => {
      window.clearTimeout(tappable);
      window.clearTimeout(swap);
      window.clearTimeout(end);
    };
  }, [leave]);

  const skip = () => {
    if (canTapRef.current) leave();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cup-upgrade-title"
      onCancel={(event) => {
        event.preventDefault();
        skip();
      }}
      onClick={skip}
      style={{ "--cup-glow": rank.glow } as CSSProperties}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none touch-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent ${isLeaving ? "dq-cup-leaving" : ""}`}
    >
      <div aria-hidden="true" className="dq-cup-veil absolute inset-0" />
      <div className="relative flex h-full flex-col items-center justify-center pb-[8dvh] text-center">
        <div className="relative grid place-items-center" style={{ width: CUP_SIZE, height: CUP_SIZE }}>
          <span aria-hidden="true" className="dq-cup-rays" />
          <span aria-hidden="true" className="dq-cup-old absolute inset-0">
            <ScoreCup tone={oldTone} score={points} size={CUP_SIZE} />
          </span>
          <div ref={cupRef} className="absolute inset-0">
            <div className="dq-cup-new">
              <ScoreCup tone={rank.tone} score={points} size={CUP_SIZE} />
            </div>
          </div>
          <span aria-hidden="true" className="dq-cup-flash" />
          {hasSwapped && !isLeaving ? <Confetti count={40} /> : null}
        </div>
        <div className="dq-cup-text px-6">
          <h2 id="cup-upgrade-title" className={`mt-3 font-display text-[40px] font-bold leading-tight ${rank.textClass}`}>
            {rank.name} cup!
          </h2>
          <p className="mt-1 text-lg font-bold text-ink">
            {next ? `Next up: ${getRank(next).name}` : "That's the top cup!"}
          </p>
          {/* The whole screen is the button, so a focus ring around these words would mislead. */}
          <button type="button" className="mt-4 min-h-11 px-6 text-sm font-bold text-ink-soft !outline-none">
            Tap to continue
          </button>
        </div>
      </div>
    </dialog>
  );
}
