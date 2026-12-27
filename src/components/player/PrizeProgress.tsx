"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { FlipAngleContext } from "@/components/player/flip-angle";
import { BAR_HEIGHT, BAR_MARGIN, BAR_VIEW_HEIGHT, createBarModel, type BarColors, type BarModel } from "@/components/quest/bar-model";
import type { CupTone } from "@/components/quest/ScoreCup";
import type { QuestProgressDTO, RewardTierDTO } from "@/types/api";

interface Rank {
  tone: CupTone;
  /** Shown in the header, and as the goal in the bar: "92 Points + 1 Booth to Silver". */
  name: string;
  textClass: string;
  /** The liquid in the progress bar while the player is working towards this rank. */
  bar: BarColors;
  glow: string;
}

const RANKS: Record<string, Rank> = {
  gold: {
    tone: "gold",
    name: "Gold",
    textClass: "text-[#ffcf3f] [text-shadow:0_2px_0_#8a5200,0_0_18px_rgba(255,207,63,0.55)]",
    bar: { top: "#ffe16b", bottom: "#ffb81f", text: "#3a2300" },
    glow: "rgba(255,200,60,0.5)",
  },
  silver: {
    tone: "silver",
    name: "Silver",
    textClass: "text-[#e6edfb] [text-shadow:0_2px_0_#56638a,0_0_18px_rgba(200,215,255,0.5)]",
    bar: { top: "#f6f9ff", bottom: "#b4c2de", text: "#18213f" },
    glow: "rgba(205,220,255,0.42)",
  },
  bronze: {
    tone: "bronze",
    name: "Bronze",
    textClass: "text-[#f0a066] [text-shadow:0_2px_0_#6e3512,0_0_18px_rgba(230,140,80,0.5)]",
    bar: { top: "#ffc596", bottom: "#dc8a50", text: "#2b1004" },
    glow: "rgba(235,145,80,0.45)",
  },
};

/** Tiers with another badge colour count as a gold-looking prize under their own name. */
export function getRank(tier: RewardTierDTO): Rank {
  return RANKS[tier.badgeColor] ?? { ...RANKS.gold, name: tier.tierName };
}

/** The next cup to aim for. Two tiers can share a cup colour, so this skips to the next colour. */
export function getNextTier(
  progress: QuestProgressDTO,
  tiers: RewardTierDTO[],
  current: RewardTierDTO | null = progress.tierEvaluation.currentTier
): RewardTierDTO | undefined {
  return tiers
    .filter(
      (t) =>
        t.isActive &&
        t.badgeColor !== current?.badgeColor &&
        (!current || t.priority > current.priority) &&
        progress.aiAssistedCluesCount <= t.maxAiAssistedClues
    )
    .sort((a, b) => a.priority - b.priority)[0];
}

/** The player's rank, for the header. */
export function RankTitle({ tier }: { tier: RewardTierDTO | null }) {
  if (!tier) {
    return <span data-rank-title className="inline-block whitespace-nowrap font-display text-[17px] font-bold leading-none text-ink-soft">No rank yet</span>;
  }
  const rank = getRank(tier);
  // Custom tier names can be long; clipping the usual three would also cut off their glow.
  const size = RANKS[tier.badgeColor] ? "whitespace-nowrap text-[length:clamp(22px,calc((100vw-262px)/4),32px)] uppercase tracking-wide" : "truncate text-xl";
  return (
    <span data-rank-title className={`inline-block max-w-full font-display font-bold leading-none ${size} ${rank.textClass}`}>
      {rank.name}
    </span>
  );
}

/** What is left to earn the next cup, beside the space for the cup itself (see PrizeCup). */
export function PrizeProgress({
  progress,
  tiers,
  current,
}: {
  progress: QuestProgressDTO;
  tiers: RewardTierDTO[];
  /** The rank to show, which trails behind the real one until the cup upgrade has played. */
  current: RewardTierDTO | null;
}) {
  const points = progress.scoreBreakdown.totalPoints;
  const booths = progress.solvedBeforeCutoffCount;

  const next = getNextTier(progress, tiers, current);

  const pointsLeft = next ? Math.max(0, next.minPoints - points) : 0;
  const boothsLeft = next ? Math.max(0, next.minCluesSolved - booths) : 0;
  const ratio = (have: number, need: number) => (need > 0 ? Math.min(1, have / need) : 1);
  const pct = next ? Math.round(Math.min(ratio(points, next.minPoints), ratio(booths, next.minCluesSolved)) * 100) : 100;
  const missing = [
    pointsLeft > 0 ? `${pointsLeft} Point${pointsLeft === 1 ? "" : "s"}` : null,
    boothsLeft > 0 ? `${boothsLeft} Booth${boothsLeft === 1 ? "" : "s"}` : null,
  ].filter(Boolean);
  const text = next
    ? missing.length > 0
      ? `${missing.join(" + ")} to ${getRank(next).name}`
      : `${getRank(next).name} reached!`
    : current
      ? "Top cup won!"
      : "Keep exploring!";

  const rank = current ? getRank(current) : null;
  const barTier = next ?? current;
  const { bar } = barTier ? getRank(barTier) : RANKS.gold;
  const filled = Math.max(pct, 7);

  return (
    <section
      className="flex h-24 items-center pl-[108px]"
      aria-label={`Score ${points}. ${rank ? `Rank ${rank.name}` : "No rank yet"}. ${text}`}
    >
      <ProgressBar percent={filled} text={text} colors={bar} />
    </section>
  );
}

/** Resting waves don't need every frame. */
const CALM_FRAME_MS = 32;

/** A glass of liquid that turns along with the card and the cup. A flat bar shows where 3D isn't available. */
function ProgressBar({ percent, text, colors }: { percent: number; text: string; colors: BarColors }) {
  const angle = useContext(FlipAngleContext);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const flatRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const [model, setModel] = useState<BarModel | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    const holder = holderRef.current;
    if (!box || !holder) return;
    let current: BarModel | null = null;
    let shownWidth = 0;
    const build = () => {
      const width = box.clientWidth;
      if (width === 0 || width === shownWidth) return;
      shownWidth = width;
      current?.dispose();
      const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const built = createBarModel(width, Math.min(3, window.devicePixelRatio || 1), isStill);
      current = built;
      if (built) {
        built.canvas.className = "block h-full w-full";
        built.canvas.addEventListener("webglcontextlost", () => {
          if (current === built) setModel(null);
        });
        holder.replaceChildren(built.canvas);
      }
      setModel(built);
    };
    const observer = new ResizeObserver(build);
    observer.observe(box);
    return () => {
      observer.disconnect();
      const old = current;
      current = null;
      old?.dispose();
    };
  }, []);

  useEffect(() => {
    const flat = flatRef.current;
    if (!model || !flat) return;
    const paint = () => {
      const { fontSize, fontWeight, fontFamily } = getComputedStyle(flat);
      model.setLook(text, `${fontWeight} ${fontSize} ${fontFamily}`, colors);
    };
    paint();
    let isGone = false;
    if (document.fonts.status !== "loaded") void document.fonts.ready.then(() => !isGone && paint());
    return () => {
      isGone = true;
    };
  }, [model, text, colors]);

  useEffect(() => model?.setLevel(percent), [model, percent]);

  // Turning draws at once, together with the cup. The waves only run while the bar can be seen.
  useEffect(() => {
    const box = boxRef.current;
    if (!model || !angle || !box) return;
    let frame = 0;
    let last = 0;
    const draw = () => {
      last = performance.now();
      model.tick(last, angle.value);
    };
    const step = () => {
      frame = window.requestAnimationFrame(step);
      const isBehind = Math.cos((angle.value * Math.PI) / 180) < -0.95;
      if (!isBehind && performance.now() - last > CALM_FRAME_MS - 6) draw();
    };
    const stop = angle.subscribe(draw);
    const observer = new IntersectionObserver(([entry]) => {
      window.cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = window.requestAnimationFrame(step);
    });
    observer.observe(box);
    return () => {
      stop();
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [angle, model]);

  return (
    <div ref={boxRef} aria-hidden="true" className="relative min-w-0 flex-1" style={{ height: BAR_HEIGHT }}>
      <div
        ref={holderRef}
        className="absolute"
        style={{ inset: `${(BAR_HEIGHT - BAR_VIEW_HEIGHT) / 2}px ${-BAR_MARGIN}px`, visibility: model ? "visible" : "hidden" }}
      />
      <div
        ref={flatRef}
        data-stand-in
        className="absolute inset-0 grid place-items-center overflow-hidden whitespace-nowrap rounded-[15px] text-[length:clamp(11.5px,3.4vw,13.5px)] font-extrabold leading-none text-ink"
        style={{ background: "#1c2a60", visibility: model ? "hidden" : "visible" }}
      >
        {text}
        <span
          className="absolute inset-0 grid place-items-center"
          style={{ background: `linear-gradient(180deg, ${colors.top}, ${colors.bottom})`, color: colors.text, clipPath: `inset(0 ${100 - percent}% 0 0)` }}
        >
          {text}
        </span>
      </div>
    </div>
  );
}
