"use client";

import { Clock, PauseCircle, Trophy } from "lucide-react";
import { PassportCrest } from "@/components/player/PassportChrome";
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
    ? "bg-[#fef3c7] text-[#78350f] border-[#d97706]"
    : isUrgent
      ? "bg-[#be123c] text-white border-[#881337] animate-pulse"
      : isWarning
        ? "bg-[#d97706] text-white border-[#92400e]"
        : "bg-[#6b1426] text-[#f2cf78] border-[#d4a843]";

  return (
    <header className="sticky top-0 z-30 border-b border-[#c8bdaa] shadow-xs">
      <div className="bg-[#6b1426] px-3 py-1.5 text-center">
        <div className="mx-auto flex max-w-md items-center justify-center gap-2">
          <PassportCrest size="sm" />
          <span className="font-passport-display text-xs font-bold tracking-[0.14em] text-[#f2cf78]">
            DISCOVERY QUEST · NYP SIT 2027
          </span>
        </div>
      </div>

      {isPaused ? (
        <div className="flex items-center justify-center gap-2 bg-[#d97706] px-3 py-1.5 text-xs font-extrabold tracking-wide text-white uppercase">
          <PauseCircle className="h-4 w-4 shrink-0" />
          <span>PAUSED BY ADMIN — Timer Frozen</span>
        </div>
      ) : null}

      <div className="bg-[#f3ece0]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="font-passport-mono rounded-md border border-[#c8bdaa] bg-[#fdfbf7] px-2.5 py-1 text-sm font-extrabold text-[#1c1514]">
              ID #{playerCode}
            </span>
            <div className="font-passport-mono flex items-center gap-1 text-sm font-extrabold text-[#6b1426]">
              <Trophy className="h-4 w-4 shrink-0 text-[#8a6414]" />
              <span>{totalPoints} PTS</span>
            </div>
          </div>

          <div
            className={`font-passport-mono flex items-center gap-1.5 rounded-lg border px-3 py-1 text-base font-extrabold shadow-xs ${timerToneClass}`}
            aria-live="off"
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span>{formatCountdownMs(remainingMs)}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
