"use client";

import { useRef, type CSSProperties, type PointerEvent } from "react";
import { CheckCircle2, Radio } from "lucide-react";
import { ClayIcon, type ClayIconName } from "@/components/quest/ClayIcons";
import { formatClockTimeWithSeconds } from "@/components/ui/format";
import type { BadgeColor, PublicPlayerDTO, RewardTierDTO } from "@/types/api";

export interface ReturnPassCardProps {
  player: PublicPlayerDTO;
  currentTier: RewardTierDTO | null;
  totalPoints: number;
  liveServerNow: number;
}

function tierLook(color: BadgeColor | undefined): { bg: string; text: string; icon: ClayIconName } {
  switch (color) {
    case "gold":
      return { bg: "linear-gradient(180deg,#ffe58a,#ffbf1f)", text: "#3a2300", icon: "crown" };
    case "silver":
      return { bg: "linear-gradient(180deg,#f3f6ff,#b9c4df)", text: "#1d2640", icon: "trophy" };
    case "bronze":
      return { bg: "linear-gradient(180deg,#ffc79a,#e0823d)", text: "#3b1a05", icon: "trophy" };
    case "emerald":
      return { bg: "linear-gradient(180deg,#8ff5c9,#22c286)", text: "#02301d", icon: "gem" };
    default:
      return { bg: "linear-gradient(180deg,#c6d2f5,#8d9cc8)", text: "#141c36", icon: "star" };
  }
}

export function ReturnPassCard({ player, currentTier, totalPoints, liveServerNow }: ReturnPassCardProps) {
  const isRedeemed = player.redeemedAt !== null;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const look = tierLook(currentTier?.badgeColor);

  // Collectible-card tilt that follows the finger.
  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * 14}deg) rotateX(${-py * 12}deg)`;
  };
  const handleLeave = () => {
    const el = cardRef.current;
    if (el) el.style.transform = "";
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
      className="transition-transform duration-300 ease-out [transform-style:preserve-3d]"
    >
      <section
        aria-label="Prize Pass"
        className="holo clay glow-gold overflow-hidden !rounded-[30px] bg-[linear-gradient(160deg,#25366f_0%,#15224b_55%,#0e1838_100%)]"
      >
        <div className="relative px-5 pb-5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-gold-soft">
              Discovery Quest · Prize Pass
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-night-950/70 px-2.5 py-1 text-xs font-bold text-mint shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)]">
              <Radio className="h-3.5 w-3.5 motion-safe:animate-pulse" aria-hidden="true" />
              <span className="dq-num">{formatClockTimeWithSeconds(liveServerNow)}</span>
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">Player ID</p>
              <p className="dq-num text-[52px] font-bold leading-none text-ink drop-shadow-[0_3px_0_rgba(0,0,0,0.5)]">
                #{player.playerCode}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">Score</p>
              <p className="dq-num text-4xl font-bold leading-none text-gold drop-shadow-[0_3px_0_rgba(120,60,0,0.6)]">
                {totalPoints}
              </p>
            </div>
          </div>
        </div>

        <div className="ticket-notch relative border-t-2 border-dashed border-white/15 px-5 pb-5 pt-4">
          <div className="flex flex-col items-start gap-2">
            <div className="w-full min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">Player</p>
              <p className="break-words font-display text-2xl font-semibold leading-tight text-ink">{player.nickname}</p>
            </div>

            {isRedeemed ? (
              <span className="dq-stamp inline-flex shrink-0 items-center gap-1.5 rounded-2xl border-2 border-mint bg-mint/15 px-3 py-1.5 font-display text-sm font-bold uppercase text-mint" style={{ "--rot": "-8deg" } as CSSProperties}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Claimed{player.redeemedTierName ? `: ${player.redeemedTierName}` : ""}
              </span>
            ) : currentTier ? (
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl py-1 pl-1 pr-3 font-display text-sm font-bold shadow-[inset_0_-3px_0_rgba(0,0,0,0.2),inset_0_2px_0_rgba(255,255,255,0.6),0_8px_16px_-8px_rgba(0,0,0,0.7)]"
                style={{ background: look.bg, color: look.text }}
              >
                <ClayIcon name={look.icon} size={30} />
                {currentTier.tierName}
              </span>
            ) : (
              <span className="pill shrink-0">Participant</span>
            )}
          </div>

          {currentTier && !isRedeemed ? (
            <p className="mt-3 text-sm font-semibold leading-relaxed text-ink-soft">
              Show this live Prize Pass at the prize booth to claim your{" "}
              <span className="font-bold text-ink">{currentTier.tierName}</span> reward ({currentTier.description}).
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
