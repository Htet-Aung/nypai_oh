"use client";

import { useState, type CSSProperties } from "react";
import { Lock, MapPin, Play } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Notice, RingProgress, rise } from "@/components/quest/QuestUi";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatClockTime, formatDurationMinutesLabel } from "@/components/ui/format";
import type { QuestStateDTO, StartWarningLevel } from "@/types/api";

export interface PreStartScreenProps {
  state: QuestStateDTO;
  liveProjectedDurationMs: number;
  liveStartWarningLevel: StartWarningLevel;
  actionLoading: boolean;
  onStartRun: () => Promise<{ ok: boolean; errorMessage?: string }>;
}

export function PreStartScreen({
  state,
  liveProjectedDurationMs,
  liveStartWarningLevel,
  actionLoading,
  onStartRun,
}: PreStartScreenProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const { player, session, timerMeta } = state;
  const isBlocked =
    liveStartWarningLevel === "blocked" || liveProjectedDurationMs <= 0 || session.status !== "active";

  const fullMs = session.playerDurationMinutes * 60_000;
  const minutesNow = isBlocked ? 0 : Math.floor(liveProjectedDurationMs / 60_000);
  const dialValue = fullMs > 0 ? (isBlocked ? 0 : liveProjectedDurationMs / fullMs) : 0;
  const dialColor = isBlocked ? "#9aaad6" : liveStartWarningLevel === "capped" ? "#ffb02e" : "#3ee0a1";

  const hasWarning = isBlocked || startError !== null || liveStartWarningLevel === "soon" || liveStartWarningLevel === "capped";

  const handleConfirmStart = async () => {
    setStartError(null);
    const res = await onStartRun();
    if (!res.ok) {
      setStartError(res.errorMessage ?? "Unable to start your quest right now.");
    }
    setConfirmOpen(false);
  };

  return (
    <div className="relative mx-auto flex h-dvh max-w-md flex-col overflow-hidden px-4 pt-[max(env(safe-area-inset-top),12px)]">
      {/*
        Exactly one screen: the owl and gaps shrink on short phones. Only a tiny screen that also has a
        warning to show can scroll, and then just this middle part, so the button never leaves.
      */}
      <div className="-mx-4 flex min-h-0 flex-1 flex-col justify-evenly gap-3 overflow-y-auto [@media(max-height:619px)]:gap-2 px-4 py-1 [scrollbar-width:none]">
        <section className="flex flex-col items-center text-center">
          <div className={`dq-drop ${hasWarning ? "[@media(max-height:619px)]:hidden" : ""}`} style={rise(1)}>
            <div className="dq-float [&>svg]:h-[clamp(60px,14dvh,124px)] [&>svg]:w-auto" style={{ "--fd": "4.4s", "--r": "-3deg" } as CSSProperties}>
              <ClayIcon name="owl" size={118} />
            </div>
          </div>
          <h1 className="dq-rise mt-1 line-clamp-2 text-[clamp(26px,4.4dvh,34px)] font-bold leading-tight text-ink" style={rise(2)}>
            Ready, {player.nickname}?
          </h1>
          <p className="dq-rise mt-1 max-w-[19rem] text-[15px] font-semibold text-ink-soft" style={rise(3)}>
            Grab a snack first. Your timer only starts when you tap Start.
          </p>
        </section>

        {hasWarning ? (
          <div className="space-y-3">
            {liveStartWarningLevel === "soon" ? (
              <Notice tone="warn" title={`Start soon to get the full ${session.playerDurationMinutes} minutes`}>
                Start before <span className="dq-num font-bold">{formatClockTime(timerMeta.latestFullRunStartAt)}</span> so
                the room deadline doesn&apos;t cut your time.
              </Notice>
            ) : null}

            {liveStartWarningLevel === "capped" ? (
              <Notice tone="danger" title="Your time will be shorter">
                If you start now you get{" "}
                <span className="dq-num font-bold">{formatDurationMinutesLabel(liveProjectedDurationMs)}</span> before play ends
                at <span className="dq-num font-bold">{formatClockTime(session.hardPlayCutoffAt)}</span>.
              </Notice>
            ) : null}

            {isBlocked ? (
              <Notice tone="info" icon={Lock} title="Play time is over">
                Please head back to {session.returnRoomLocation} and ask staff if you need help.
              </Notice>
            ) : null}

            {startError ? (
              <Notice tone="danger" role="alert" className="dq-shake">
                {startError}
              </Notice>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <section className="clay glow-gold dq-rise flex flex-col justify-center p-4" style={rise(4)}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-gold-soft">Your player ID</p>
            <p className="dq-num mt-0.5 text-[clamp(36px,12.4vw,48px)] font-bold leading-none text-gold drop-shadow-[0_3px_0_rgba(120,60,0,0.6)]">
              #{player.playerCode}
            </p>
            <p className="mt-2 text-xs font-bold leading-snug text-ink-soft">
              Remember it. You need it for prizes and to get back in.
            </p>
          </section>

          <section className="clay dq-rise flex w-[clamp(104px,34vw,132px)] flex-col items-center justify-center p-3 [&_svg]:max-w-full [@media(max-height:619px)]:p-2" style={rise(5)}>
            <RingProgress value={dialValue} size={96} stroke={9} color={dialColor}>
              <span className="flex flex-col items-center leading-none">
                <span className="dq-num text-3xl font-bold text-ink">{minutesNow}</span>
                <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">min</span>
              </span>
            </RingProgress>
            <p className="mt-2 text-center text-[11px] font-extrabold uppercase tracking-wide text-ink-muted">Quest time</p>
          </section>
        </div>

        <section className="clay dq-rise flex items-center gap-3 p-3.5" style={rise(6)}>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coral/20 shadow-[inset_0_2px_6px_rgba(0,0,0,0.4)]">
            <MapPin className="h-6 w-6 text-coral" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">Return room</p>
            <p className="font-display text-lg font-semibold leading-tight text-ink">{session.returnRoomLocation}</p>
            <p className="mt-0.5 text-sm font-bold text-ink-soft">
              by <span className="dq-num text-gold">{formatClockTime(session.returnByAt)}</span>
              {session.hardPlayCutoffAt ? (
                <>
                  {" "}
                  · play ends <span className="dq-num text-ink">{formatClockTime(session.hardPlayCutoffAt)}</span>
                </>
              ) : null}
            </p>
          </div>
        </section>

        {hasWarning ? null : (
          <section className="clay-inset dq-rise flex items-center gap-3 px-4 py-3 [@media(max-height:689px)]:hidden" style={rise(7)}>
            <Lock className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
            <p className="text-sm font-bold text-ink-soft">Booth clues stay locked until you start.</p>
          </section>
        )}
      </div>

      <div className="shrink-0 pb-[max(env(safe-area-inset-bottom),18px)] pt-3 [@media(max-height:619px)]:pt-2">
        <div className="dq-rise relative" style={rise(8)}>
          {isBlocked ? null : (
            <span aria-hidden="true" className="dq-pulse pointer-events-none absolute inset-0 rounded-[26px]" />
          )}
          <button
            type="button"
            disabled={isBlocked || actionLoading}
            onClick={() => setConfirmOpen(true)}
            className="btn3d btn3d-gold btn-shine w-full rounded-[26px] py-5 text-2xl [@media(max-height:619px)]:py-3.5"
            style={{ "--lift": "8px" } as CSSProperties}
          >
            <Play className="h-7 w-7 fill-current" aria-hidden="true" />
            {actionLoading ? "Starting…" : "Start my quest"}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        icon="rocket"
        title="Start the clock?"
        description={`You get ${formatDurationMinutesLabel(liveProjectedDurationMs)}. Only staff can pause it, so be ready to explore!`}
        confirmLabel="Yes, start now!"
        cancelLabel="Not yet"
        loading={actionLoading}
        onConfirm={() => void handleConfirmStart()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
