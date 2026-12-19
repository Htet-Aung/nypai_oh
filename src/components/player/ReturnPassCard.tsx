"use client";

import { Award, CheckCircle2, Clock } from "lucide-react";
import { PassportCrest } from "@/components/player/PassportChrome";
import {
  formatClockTimeWithSeconds,
  getTierBadgeClasses,
} from "@/components/ui/format";
import type { PublicPlayerDTO, RewardTierDTO } from "@/types/api";

export interface ReturnPassCardProps {
  player: PublicPlayerDTO;
  currentTier: RewardTierDTO | null;
  totalPoints: number;
  liveServerNow: number;
}

export function ReturnPassCard({
  player,
  currentTier,
  totalPoints,
  liveServerNow,
}: ReturnPassCardProps) {
  const isRedeemed = player.redeemedAt !== null;

  return (
    <section className="overflow-hidden rounded-xl border-2 border-[#d4a843] bg-[#fdfbf7] shadow-sm">
      <div className="relative bg-[#6b1426] px-5 py-4 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-sm border border-[#d4a843]/55"
        />
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PassportCrest size="sm" />
            <span className="font-passport-display text-xs font-bold tracking-[0.12em] text-[#f2cf78]">
              NYP SIT RETURN PASS
            </span>
          </div>
          <span className="font-passport-mono inline-flex items-center gap-1.5 rounded-md border border-[#d4a843]/60 bg-[#4d0d1b] px-2.5 py-1 text-xs font-bold text-[#f2cf78]">
            <Clock className="h-3.5 w-3.5" />
            {formatClockTimeWithSeconds(liveServerNow)}
          </span>
        </div>

        <div className="relative mt-4 flex items-baseline justify-between gap-3">
          <div>
            <p className="font-passport-mono text-[10px] font-bold tracking-widest text-[#f5e3b3] uppercase">
              Passport No.
            </p>
            <p className="font-passport-mono text-4xl font-extrabold tracking-tight text-white">
              #{player.playerCode}
            </p>
          </div>
          <div className="text-right">
            <p className="font-passport-mono text-[10px] font-bold tracking-widest text-[#f5e3b3] uppercase">
              Total Score
            </p>
            <p className="font-passport-mono text-3xl font-extrabold text-[#f2cf78]">
              {totalPoints} <span className="text-base font-bold">PTS</span>
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t-2 border-dashed border-[#c8bdaa] p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-passport-mono text-[10px] font-bold tracking-wider text-[#7a6a63] uppercase">
              Explorer
            </p>
            <p className="text-lg font-extrabold text-[#1c1514]">
              {player.nickname}
            </p>
          </div>

          {isRedeemed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#047857] bg-[#ecfdf5] px-3 py-1 text-xs font-extrabold text-[#065f46]">
              <CheckCircle2 className="h-4 w-4 text-[#047857]" />
              Redeemed{player.redeemedTierName ? `: ${player.redeemedTierName}` : ""}
            </span>
          ) : currentTier ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${getTierBadgeClasses(currentTier.badgeColor)}`}
            >
              <Award className="h-4 w-4" />
              {currentTier.tierName}
            </span>
          ) : (
            <span className="rounded-full border border-[#c8bdaa] bg-[#f3ece0] px-3 py-1 text-xs font-bold text-[#564843]">
              Participant
            </span>
          )}
        </div>

        {currentTier && !isRedeemed ? (
          <p className="text-xs leading-relaxed text-[#564843]">
            Show this live pass at the prize booth in the return room to claim your{" "}
            <span className="font-bold text-[#1c1514]">
              {currentTier.tierName}
            </span>{" "}
            reward ({currentTier.description}).
          </p>
        ) : null}
      </div>
    </section>
  );
}
