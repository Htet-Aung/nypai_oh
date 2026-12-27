"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { flushSync } from "react-dom";
import { getNextTier, getRank } from "@/components/player/PrizeProgress";
import { MODEL_UNITS } from "@/components/quest/cup-model";
import { ScoreCup, type CupTone } from "@/components/quest/ScoreCup";
import type { Solid } from "@/components/quest/solid";
import { createSparks, type Sparks } from "@/components/quest/totem-sparks";
import { useCupModel } from "@/components/quest/use-cup-model";
import { stopVibrating, vibrateForCup, vibrateForCupLanding } from "@/components/quest/vibrate";
import type { QuestStateDTO, RewardTierDTO } from "@/types/api";

const CUP_KEY = "dq_cup_seen";
/** The map settles, the old cup shows, spins up, and the new one pops out. Matches the delays in quest-theme.css. */
const OLD_IN_MS = 470;
const SPIN_UP_MS = 1000;
const SWAP_MS = 1650;
const POP_MS = 1500;
const STAYS_MS = 5000;
/** Taps before this were meant for the page, which was still on screen. */
const IGNORE_TAPS_MS = 750;
const FLY_MS = 460;
const CUP_SIZE = 210;
/** How big the new cup gets as it pops */
const POP_SCALE = 1.45;
const MODEL_SIZE = (CUP_SIZE * MODEL_UNITS) / 64;

interface Pose {
  opacity: number;
  scale: number;
  /** Pixels down */
  drop: number;
  roll: number;
  tip: number;
  spin: number;
}

const STILL: Pose = { opacity: 1, scale: 1, drop: 0, roll: 0, tip: 0, spin: 0 };
const HIDDEN: Pose = { ...STILL, opacity: 0 };
const part = (ms: number, from: number, to: number) => Math.max(0, Math.min(1, (ms - from) / (to - from)));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Pops in, waits long enough to be recognised, then spins faster and faster while it shrinks. */
function poseOldCup(ms: number): Pose {
  if (ms < OLD_IN_MS || ms >= SWAP_MS) return HIDDEN;
  const shown = smooth(part(ms, OLD_IN_MS, OLD_IN_MS + 260));
  const wound = part(ms, SPIN_UP_MS, SWAP_MS);
  return {
    opacity: shown,
    scale: (0.6 + 0.4 * shown) * (1 - 0.6 * wound ** 2.5),
    drop: 0,
    roll: Math.sin(wound * 26) * 5 * wound,
    tip: 0,
    spin: 720 * wound ** 2.4,
  };
}

/**
 * The totem pop: bursts out big towards the player, and everything winds down together. One spin that
 * only ever slows, one sway to each side that dies out, and then it just floats, facing the player.
 */
function poseNewCup(ms: number): Pose {
  if (ms < SWAP_MS) return HIDDEN;
  const t = part(ms, SWAP_MS, SWAP_MS + POP_MS);
  const out = 1 - (1 - part(t, 0, 0.26)) ** 3;
  const back = smooth(part(t, 0.3, 0.95));
  const sway = Math.sin(t * Math.PI * 2.5) * (1 - t) ** 2;
  const rested = Math.max(0, ms - SWAP_MS - POP_MS * 0.95) / 1000;
  return {
    opacity: 1,
    scale: 0.3 + (POP_SCALE - 0.3) * out - (POP_SCALE - 1) * back,
    drop: 70 * (1 - out) - 14 * out * (1 - back) - 2.5 * (1 - Math.cos(rested * 1.9)),
    roll: sway * 13,
    tip: sway * 18,
    spin: -1080 * (1 - t) ** 3,
  };
}

/** A cup that can be posed every frame: the 3D one, or the flat one where 3D isn't available. */
function PosedCup({ tone, score, poseRef, isShown, zoom }: { tone: CupTone; score: number; poseRef: RefObject<((pose: Pose) => void) | null>; isShown: boolean; zoom?: number }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const flatRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<Solid | null>(null);
  const model = useCupModel({ flatRef, holderRef, tone, score, size: CUP_SIZE, isWhole: true, zoom });

  useLayoutEffect(() => {
    modelRef.current = model;
  }, [model]);

  useLayoutEffect(() => {
    poseRef.current = ({ opacity, scale, drop, roll, tip, spin }) => {
      const box = boxRef.current;
      if (!box) return;
      box.style.opacity = String(opacity);
      box.style.transform = `translateY(${drop}px) rotate(${roll}deg) scale(${scale})`;
      // The sparkles belong to a cup that faces the player.
      box.style.setProperty("--facing", Math.abs(spin) < 25 ? "1" : "0");
      if (opacity > 0) modelRef.current?.draw(tip, spin);
    };
  }, [poseRef]);

  return (
    <div ref={boxRef} className="absolute inset-0 will-change-transform" style={{ opacity: isShown ? 1 : 0 }}>
      <div
        ref={holderRef}
        className="absolute"
        style={{ width: MODEL_SIZE, height: MODEL_SIZE, left: (CUP_SIZE - MODEL_SIZE) / 2, top: (CUP_SIZE - MODEL_SIZE) / 2, visibility: model ? undefined : "hidden" }}
      />
      <div ref={flatRef} className={`absolute inset-0 ${model ? "dq-cup-painted" : ""}`}>
        <ScoreCup tone={tone} score={score} size={CUP_SIZE} />
      </div>
    </div>
  );
}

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
 * The old cup spins up, the new one pops out of it like a totem, and flies to its place on the page. Closes by
 * itself or with a tap anywhere, since the player's timer keeps running.
 */
export function CupUpgrade({ change, state, onClose }: { change: CupChange; state: QuestStateDTO; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cupRef = useRef<HTMLDivElement | null>(null);
  const isLeavingRef = useRef(false);
  const canTapRef = useRef(false);
  const sparksRef = useRef<HTMLCanvasElement | null>(null);
  const poseOldRef = useRef<((pose: Pose) => void) | null>(null);
  const poseNewRef = useRef<((pose: Pose) => void) | null>(null);
  const [isStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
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
    if (!cup || !home || isStill) {
      onClose();
      return;
    }
    setIsLeaving(true);
    stopVibrating();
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
      vibrateForCupLanding();
      for (const part of document.querySelectorAll("[data-score-cup], [data-rank-title]")) {
        part.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], {
          duration: 380,
          easing: "ease-out",
        });
      }
    };
  }, [onClose, isStill]);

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
    const end = window.setTimeout(leave, STAYS_MS);
    return () => {
      window.clearTimeout(tappable);
      window.clearTimeout(end);
    };
  }, [leave]);

  // One clock moves both cups and the sparks.
  useEffect(() => {
    if (isStill) return;
    let frame = 0;
    let start: number | null = null;
    let sparks: Sparks | null = null;
    let leftAt: { ms: number; spin: number; drop: number } | null = null;
    const step = (now: number) => {
      frame = window.requestAnimationFrame(step);
      if (start === null) {
        start = now;
        vibrateForCup({ shows: OLD_IN_MS, windsUp: SPIN_UP_MS, pops: SWAP_MS });
      }
      const ms = now - start;
      if (isLeavingRef.current) {
        // Turns to the front on the way, to land exactly like the cup on the page
        if (!leftAt) {
          const isLanded = ms >= SWAP_MS + POP_MS;
          leftAt = { ms, spin: isLanded ? 0 : -360, drop: isLanded ? poseNewCup(ms).drop : 0 };
        }
        const left = 1 - smooth(part(ms - leftAt.ms, 0, FLY_MS * 0.85));
        poseOldRef.current?.(HIDDEN);
        poseNewRef.current?.({ ...STILL, spin: leftAt.spin * left, drop: leftAt.drop * left });
      } else {
        poseOldRef.current?.(poseOldCup(ms));
        poseNewRef.current?.(poseNewCup(ms));
      }
      const canvas = sparksRef.current;
      const cup = cupRef.current;
      if (ms < SWAP_MS || !canvas || !cup) return;
      if (!sparks) {
        const { left, top, width, height } = cup.getBoundingClientRect();
        sparks = createSparks(canvas, { x: left + width / 2, y: top + height / 2 }, rank.glow);
      }
      sparks.draw(ms - SWAP_MS);
    };
    frame = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(frame);
      stopVibrating();
    };
  }, [isStill, rank.glow]);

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
      <canvas ref={sparksRef} aria-hidden="true" className="dq-cup-sparks pointer-events-none absolute inset-0 h-full w-full" />
      <div className="relative flex h-full flex-col items-center justify-center pb-[8dvh] text-center">
        <div className="relative grid place-items-center" style={{ width: CUP_SIZE, height: CUP_SIZE }}>
          <span aria-hidden="true" className="dq-cup-rays" />
          <div aria-hidden="true" className="absolute inset-0">
            <PosedCup tone={oldTone} score={points} poseRef={poseOldRef} isShown={false} />
          </div>
          <div ref={cupRef} aria-hidden="true" className="absolute inset-0">
            <PosedCup tone={rank.tone} score={points} poseRef={poseNewRef} isShown={isStill} zoom={POP_SCALE} />
          </div>
          <span aria-hidden="true" className="dq-cup-flash" />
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
