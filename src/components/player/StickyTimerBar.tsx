"use client";

import { Clock, PauseCircle, Trophy } from "lucide-react";
import { formatCountdownMs } from "@/components/ui/format";
import type { PlayerRunStatus } from "@/types/api";

export interface StickyTimerBarProps {
  runStatus: PlayerRunStatus;
  remainingMs: number;
  playerCode: string;
  totalPoints: number;
}

const TEN_MINUTES_MS = 10 * 60_000;
const THREE_MINUTES_MS = 3 * 60_000;

export function StickyTimerBar({
  runStatus,
  remainingMs,
  playerCode,
  totalPoints,
}: StickyTimerBarProps) {
  const isPaused = runStatus === "paused";
  const isUrgent = !isPaused && remainingMs > 0 && remainingMs < THREE_MINUTES_MS;
  const isWarning =
    !isPaused && remainingMs >= THREE_MINUTES_MS && remainingMs < TEN_MINUTES_MS;

  const timerToneClass = isPaused
    ? "bg-amber-100 text-amber-950 border-amber-300"
    : isUrgent
      ? "bg-rose-600 text-white border-rose-700 animate-pulse"
      : isWarning
        ? "bg-amber-500 text-slate-950 border-amber-600"
        : "bg-slate-900 text-white border-slate-800";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      {isPaused ? (
        <div className="flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-xs font-bold tracking-wide text-slate-950 uppercase">
          <PauseCircle className="h-4 w-4 shrink-0" />
          <span>PAUSED BY ADMIN — Timer Frozen</span>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-sm font-bold text-slate-900 tabular-nums">
            #{playerCode}
          </span>
          <div className="flex items-center gap-1 text-sm font-bold text-indigo-700 tabular-nums">
            <Trophy className="h-4 w-4 shrink-0" />
            <span>{totalPoints} pts</span>
          </div>
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-base font-extrabold tabular-nums shadow-xs ${timerToneClass}`}
          aria-live="off"
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span>{formatCountdownMs(remainingMs)}</span>
        </div>
      </div>
    </header>
  );
}
