"use client";

import { ChevronLeft, MapPin, PauseCircle } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { QuestLink } from "@/components/quest/QuestNav";
import { RingProgress, useCountUp } from "@/components/quest/QuestUi";
import { formatClockTime, formatCountdownMs } from "@/components/ui/format";
import type { PlayerRunStatus } from "@/types/api";

export interface StickyTimerBarProps {
  runStatus: PlayerRunStatus;
  remainingMs: number;
  allocatedMs: number;
  playerCode: string;
  totalPoints: number;
  solvedCount: number;
  totalBooths: number;
  returnRoomLocation: string;
  returnByAt: number | null;
  backHref?: string;
}

const TEN_MINUTES_MS = 10 * 60_000;
const THREE_MINUTES_MS = 3 * 60_000;

/**
 * Game HUD: floating glass bar with ID chip, star progress track (booths)
 * with live points, and a countdown pill with a draining ring.
 */
export function StickyTimerBar({
  runStatus,
  remainingMs,
  allocatedMs,
  playerCode,
  totalPoints,
  solvedCount,
  totalBooths,
  returnRoomLocation,
  returnByAt,
  backHref,
}: StickyTimerBarProps) {
  const isPaused = runStatus === "paused";
  const isUrgent = !isPaused && remainingMs > 0 && remainingMs < THREE_MINUTES_MS;
  const isWarning = !isPaused && remainingMs >= THREE_MINUTES_MS && remainingMs < TEN_MINUTES_MS;
  const points = useCountUp(totalPoints);

  const ringColor = isPaused ? "#9aaad6" : isUrgent ? "#ff5d7d" : isWarning ? "#ffb02e" : "#3ee0a1";
  const timeText = isUrgent ? "text-coral" : isWarning ? "text-amber" : "text-ink";
  const ringValue = allocatedMs > 0 ? remainingMs / allocatedMs : 0;
  const boothPct = totalBooths > 0 ? Math.round((solvedCount / totalBooths) * 100) : 0;

  return (
    <header className="sticky top-0 z-30 bg-[linear-gradient(180deg,rgba(9,16,40,0.96)_0%,rgba(9,16,40,0.9)_78%,rgba(9,16,40,0)_100%)] px-3 pb-3 pt-[max(env(safe-area-inset-top),10px)] backdrop-blur-md [mask-image:linear-gradient(180deg,#000_86%,transparent)]">
      <div className="mx-auto max-w-md">
        <div className="glass flex items-center gap-2 rounded-[26px] p-2">
          {backHref ? (
            <QuestLink
              href={backHref}
              kind="back"
              aria-label="Back to quest map"
              className="btn3d btn3d-ghost btn-round shrink-0"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </QuestLink>
          ) : null}

          <div className="flex shrink-0 flex-col items-center justify-center rounded-[16px] bg-night-950/60 px-2.5 py-1 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">ID</span>
            <span className="dq-num text-[17px] font-bold leading-none text-gold">#{playerCode}</span>
          </div>

          <div
            className="flex min-w-0 flex-1 items-center gap-1.5"
            role="group"
            aria-label={`${totalPoints} points, ${solvedCount} of ${totalBooths} booths cleared`}
          >
            <span className="shrink-0" aria-hidden="true">
              <ClayIcon name="star" size={32} />
            </span>
            <div className="min-w-0 flex-1" aria-hidden="true">
              <div className="flex items-baseline justify-between gap-1 leading-none">
                <span className="dq-num truncate text-lg font-bold text-gold">
                  {points}
                  <span className="ml-0.5 text-[10px] font-extrabold text-gold-soft">PTS</span>
                </span>
                <span className="dq-num shrink-0 text-[11px] font-bold text-ink-muted">
                  {solvedCount}/{totalBooths}
                </span>
              </div>
              <div className="track track-gold mt-1 h-[10px]">
                <i style={{ width: `calc(${Math.max(boothPct, 6)}% - 4px)`, insetBlock: "2px" }} />
              </div>
            </div>
          </div>

          <div
            className={`flex shrink-0 items-center gap-1.5 rounded-[18px] bg-night-950/60 py-1 pl-1 pr-2.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)] ${isUrgent ? "dq-urgent" : ""}`}
            aria-label={isPaused ? "Timer paused by admin" : `Time left ${formatCountdownMs(remainingMs)}`}
          >
            <RingProgress value={ringValue} size={34} stroke={4} color={ringColor}>
              {isPaused ? <PauseCircle className="h-4 w-4 text-ink-muted" aria-hidden="true" /> : null}
            </RingProgress>
            <span className={`dq-num text-lg font-bold ${timeText}`} aria-live="off">
              {formatCountdownMs(remainingMs)}
            </span>
          </div>
        </div>

        {isPaused ? (
          <div className="mt-2 flex items-center justify-center gap-2 rounded-full bg-amber px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[#3a2300] shadow-[0_6px_16px_-6px_rgba(255,176,46,0.7)]">
            <PauseCircle className="h-4 w-4" aria-hidden="true" />
            Paused by staff — timer frozen
          </div>
        ) : null}

        <div className="mt-1.5 flex items-center justify-between gap-2 px-2 text-[11px] font-bold text-ink-soft">
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
            <span className="truncate">{returnRoomLocation}</span>
          </span>
          <span className="shrink-0 text-gold">Back by {formatClockTime(returnByAt)}</span>
        </div>
      </div>
    </header>
  );
}
