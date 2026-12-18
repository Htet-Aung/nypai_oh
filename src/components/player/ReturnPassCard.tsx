"use client";

import { Award, CheckCircle2, Clock } from "lucide-react";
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
    <section className="overflow-hidden rounded-2xl border-2 border-slate-900 bg-white shadow-sm">
      <div className="bg-slate-950 px-5 py-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
            NYP SIT Return &amp; Prize Pass
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-emerald-300 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {formatClockTimeWithSeconds(liveServerNow)}
          </span>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs text-white/75">Player ID</p>
            <p className="text-4xl font-black tracking-tight text-white tabular-nums">
              #{player.playerCode}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/75">Total Score</p>
            <p className="text-3xl font-extrabold text-indigo-300 tabular-nums">
              {totalPoints} <span className="text-base font-semibold">pts</span>
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">Player</p>
            <p className="text-lg font-bold text-slate-950">
              {player.nickname}
            </p>
          </div>

          {isRedeemed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Redeemed{player.redeemedTierName ? `: ${player.redeemedTierName}` : ""}
            </span>
          ) : currentTier ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${getTierBadgeClasses(currentTier.badgeColor)}`}
            >
              <Award className="h-4 w-4" />
              {currentTier.tierName}
            </span>
          ) : (
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              Participant
            </span>
          )}
        </div>

        {currentTier && !isRedeemed ? (
          <p className="text-xs leading-relaxed text-slate-600">
            Show this live pass at the prize booth in the return room to claim your{" "}
            <span className="font-semibold text-slate-900">
              {currentTier.tierName}
            </span>{" "}
            reward ({currentTier.description}).
          </p>
        ) : null}
      </div>
    </section>
  );
}
