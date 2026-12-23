"use client";

import { ScoreCup, type CupTone } from "@/components/quest/ClayIcons";
import { useCountUp } from "@/components/quest/QuestUi";
import type { QuestProgressDTO, RewardTierDTO } from "@/types/api";

interface Rank {
  tone: CupTone;
  /** Shown in the header, and as the goal in the bar: "92 Points + 1 Booth to Silver". */
  name: string;
  textClass: string;
  /** Colours the progress bar while the player is working towards this rank. */
  barClass: string;
  glow: string;
}

const RANKS: Record<string, Rank> = {
  gold: {
    tone: "gold",
    name: "Gold",
    textClass: "text-[#ffcf3f] [text-shadow:0_2px_0_#8a5200,0_0_18px_rgba(255,207,63,0.55)]",
    barClass: "bg-[linear-gradient(90deg,#ffb81f,#ffe16b)] text-[#3a2300]",
    glow: "rgba(255,200,60,0.5)",
  },
  silver: {
    tone: "silver",
    name: "Silver",
    textClass: "text-[#e6edfb] [text-shadow:0_2px_0_#56638a,0_0_18px_rgba(200,215,255,0.5)]",
    barClass: "bg-[linear-gradient(90deg,#a9b8d6,#f1f5ff)] text-[#18213f]",
    glow: "rgba(205,220,255,0.42)",
  },
  bronze: {
    tone: "bronze",
    name: "Bronze",
    textClass: "text-[#f0a066] [text-shadow:0_2px_0_#6e3512,0_0_18px_rgba(230,140,80,0.5)]",
    barClass: "bg-[linear-gradient(90deg,#d6844a,#ffc596)] text-[#2b1004]",
    glow: "rgba(235,145,80,0.45)",
  },
};

/** Tiers with another badge colour count as a gold-looking prize under their own name. */
function getRank(tier: RewardTierDTO): Rank {
  return RANKS[tier.badgeColor] ?? { ...RANKS.gold, name: tier.tierName };
}

/** The player's rank, for the header. */
export function RankTitle({ tier }: { tier: RewardTierDTO | null }) {
  if (!tier) {
    return <span className="whitespace-nowrap font-display text-[17px] font-bold leading-none text-ink-soft">No rank yet</span>;
  }
  const rank = getRank(tier);
  // Custom tier names can be long; clipping the usual three would also cut off their glow.
  const size = RANKS[tier.badgeColor] ? "whitespace-nowrap text-[length:clamp(22px,calc((100vw-262px)/4),32px)] uppercase tracking-wide" : "truncate text-xl";
  return (
    <span className={`font-display font-bold leading-none ${size} ${rank.textClass}`}>
      {rank.name}
    </span>
  );
}

/** The cup won so far with the total score in it, and what is left to earn the next one. */
export function PrizeProgress({ progress, tiers }: { progress: QuestProgressDTO; tiers: RewardTierDTO[] }) {
  const current = progress.tierEvaluation.currentTier;
  const points = progress.scoreBreakdown.totalPoints;
  const booths = progress.solvedBeforeCutoffCount;
  const shownPoints = useCountUp(points);

  // Two tiers can share a cup colour, so aim for the next cup rather than the next tier.
  const next = tiers
    .filter(
      (t) =>
        t.isActive &&
        t.badgeColor !== current?.badgeColor &&
        (!current || t.priority > current.priority) &&
        progress.aiAssistedCluesCount <= t.maxAiAssistedClues
    )
    .sort((a, b) => a.priority - b.priority)[0];

  const pointsLeft = next ? Math.max(0, next.minPoints - points) : 0;
  const boothsLeft = next ? Math.max(0, next.minCluesSolved - booths) : 0;
  const ratio = (have: number, need: number) => (need > 0 ? Math.min(1, have / need) : 1);
  const pct = next ? Math.round(Math.min(ratio(points, next.minPoints), ratio(booths, next.minCluesSolved)) * 100) : 100;
  const text = next
    ? `${[
        pointsLeft > 0 ? `${pointsLeft} Point${pointsLeft === 1 ? "" : "s"}` : null,
        boothsLeft > 0 ? `${boothsLeft} Booth${boothsLeft === 1 ? "" : "s"}` : null,
      ]
        .filter(Boolean)
        .join(" + ")} to ${getRank(next).name}`
    : current
      ? "Top cup won!"
      : "Keep exploring!";

  const rank = current ? getRank(current) : null;
  const barTier = next ?? current;
  const barClass = (barTier ? getRank(barTier) : RANKS.gold).barClass;

  return (
    <section
      className="relative flex items-center gap-3"
      aria-label={`Score ${points}. ${rank ? `Rank ${rank.name}` : "No rank yet"}. ${text}`}
    >
      <span
        aria-hidden="true"
        className="absolute -left-8 top-1/2 h-40 w-40 -translate-y-1/2"
        style={{ background: `radial-gradient(circle, ${rank?.glow ?? "rgba(120,150,255,0.35)"} 0%, transparent 66%)` }}
      />
      <span className="relative shrink-0">
        <ScoreCup tone={rank?.tone ?? "empty"} score={shownPoints} size={96} />
      </span>
      {/* Letters sit high in their line, so both copies get a nudge down to look centred. */}
      <div className="track h-9 min-w-0 flex-1" aria-hidden="true">
        <span className="absolute inset-[2px] grid place-items-center pt-[3px] whitespace-nowrap text-[length:clamp(11.5px,3.4vw,13.5px)] font-extrabold leading-none text-ink">
          {text}
        </span>
        {/* The filled part repeats the text in a dark colour, so it reads on both halves of the bar. */}
        <span
          className={`absolute inset-[2px] grid place-items-center rounded-full pt-[3px] whitespace-nowrap text-[length:clamp(11.5px,3.4vw,13.5px)] font-extrabold leading-none transition-[clip-path] duration-700 ${barClass}`}
          style={{ clipPath: `inset(0 ${100 - Math.max(pct, 7)}% 0 0 round 999px)` }}
        >
          {text}
        </span>
      </div>
    </section>
  );
}
