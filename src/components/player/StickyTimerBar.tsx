"use client";

import type { ReactNode } from "react";
import { ChevronLeft, MapPin, PauseCircle } from "lucide-react";
import { QuestLink, type NavKind } from "@/components/quest/QuestNav";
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
  /** Shown in the middle in place of the score and booth count. */
  title?: ReactNode;
  /** Set to false where the page already shows the return room and time. */
  showReturnInfo?: boolean;
  /** Set to false where the page tells the player about a pause itself. */
  showPausedBar?: boolean;
  backHref?: string;
  /** "back" pulls the camera out onto the map; "fade" is for the list. */
  backKind?: NavKind;
}

const TEN_MINUTES_MS = 10 * 60_000;
const THREE_MINUTES_MS = 3 * 60_000;

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="flex flex-col items-center leading-none">
      <span className="text-[10px] font-extrabold uppercase text-ink-soft">{label}</span>
      <span className="dq-num mt-1 text-[19px] font-bold leading-none text-ink">{value}</span>
    </span>
  );
}

/** Game HUD: ID chip, score and booths cleared, and a countdown with a draining ring. */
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
  title,
  showReturnInfo = true,
  showPausedBar = true,
  backHref,
  backKind = "back",
}: StickyTimerBarProps) {
  const isPaused = runStatus === "paused";
  const isUrgent = !isPaused && remainingMs > 0 && remainingMs < THREE_MINUTES_MS;
  const isWarning = !isPaused && remainingMs >= THREE_MINUTES_MS && remainingMs < TEN_MINUTES_MS;
  const points = useCountUp(totalPoints);

  const ringColor = isPaused ? "#9aaad6" : isUrgent ? "#ff5d7d" : isWarning ? "#ffb02e" : "#3ee0a1";
  const timeText = isUrgent ? "text-coral" : isWarning ? "text-amber" : "text-ink";
  const ringValue = allocatedMs > 0 ? remainingMs / allocatedMs : 0;

  return (
    <header className="sticky top-0 z-30 bg-[#091028] pb-2.5 pt-[max(env(safe-area-inset-top),10px)]">
      <div className="mx-auto max-w-md px-2.5">
        {/* With a title, equal side columns keep it in the exact middle. */}
        <div className={`glass items-center gap-2 rounded-[26px] p-2 ${title ? "grid grid-cols-[1fr_auto_1fr]" : "flex"}`}>
          {backHref ? (
            <QuestLink
              href={backHref}
              kind={backKind}
              aria-label="Back to quest map"
              className="btn3d btn3d-ghost btn-round shrink-0"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </QuestLink>
          ) : null}

          <div className="flex shrink-0 flex-col items-center justify-center justify-self-start rounded-[16px] bg-night-950/60 px-2.5 py-1 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">ID</span>
            <span className="dq-num text-[17px] font-bold leading-none text-gold">#{playerCode}</span>
          </div>

          {title ? (
            <div className="flex min-w-0 flex-1 items-center justify-center">{title}</div>
          ) : (
          <div
            className="flex min-w-0 flex-1 items-center justify-evenly gap-1.5"
            role="group"
            aria-label={`Score ${totalPoints}, ${solvedCount} of ${totalBooths} booths cleared`}
          >
            <Stat label="Score" value={points} />
            <Stat label="Booths" value={`${solvedCount}/${totalBooths}`} />
          </div>
          )}

          <div
            data-intro="timer"
            className={`flex shrink-0 items-center gap-1.5 justify-self-end rounded-[18px] bg-night-950/60 py-1 pl-1 pr-2.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)] ${isUrgent ? "dq-urgent" : ""}`}
            aria-label={isPaused ? "Timer paused by staff" : `Time left ${formatCountdownMs(remainingMs)}`}
          >
            <RingProgress value={ringValue} size={34} stroke={4} color={ringColor}>
              {isPaused ? <PauseCircle className="h-4 w-4 text-ink-muted" aria-hidden="true" /> : null}
            </RingProgress>
            <span className={`dq-num text-lg font-bold ${timeText}`} aria-live="off">
              {formatCountdownMs(remainingMs)}
            </span>
          </div>
        </div>

        {isPaused && showPausedBar ? (
          <div className="mt-2 flex items-center justify-center gap-2 rounded-full bg-amber px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[#3a2300] shadow-[0_6px_16px_-6px_rgba(255,176,46,0.7)]">
            <PauseCircle className="h-4 w-4" aria-hidden="true" />
            Paused by staff — timer frozen
          </div>
        ) : null}

        {showReturnInfo ? (
        <div className="mt-1.5 flex items-center justify-between gap-2 px-2 text-[11px] font-bold text-ink-soft">
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
            <span className="truncate">{returnRoomLocation}</span>
          </span>
          <span className="shrink-0 text-gold">Back by {formatClockTime(returnByAt)}</span>
        </div>
        ) : null}
      </div>
    </header>
  );
}
