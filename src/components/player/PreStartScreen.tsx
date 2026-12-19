"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Clock,
  Lock,
  MapPin,
  Play,
  ShieldAlert,
} from "lucide-react";
import { PassportCoverBanner } from "@/components/player/PassportChrome";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  formatClockTime,
  formatDurationMinutesLabel,
} from "@/components/ui/format";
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
    liveStartWarningLevel === "blocked" ||
    liveProjectedDurationMs <= 0 ||
    session.status !== "active";

  const handleConfirmStart = async () => {
    setStartError(null);
    const res = await onStartRun();
    if (!res.ok) {
      setStartError(res.errorMessage ?? "Unable to start your quest right now.");
    }
    setConfirmOpen(false);
  };

  return (
    <div className="pb-10">
      <PassportCoverBanner
        mrzLine={`PASSPORT #${player.playerCode} · READY FOR DEPARTURE`}
      />

      <div className="mx-auto max-w-md space-y-4 px-4 pt-5">
        <section className="rounded-xl border border-[#c8bdaa] bg-[#fdfbf7]/95 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-passport-mono text-[11px] font-bold tracking-wider text-[#7a6a63] uppercase">
                {session.name}
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#1c1514]">
                Ready, {player.nickname}?
              </h2>
            </div>
            <div className="shrink-0 rounded-lg border-2 border-[#d4a843] bg-[#6b1426] px-3.5 py-2 text-right">
              <span className="font-passport-mono block text-[10px] font-bold tracking-widest text-[#f5e3b3] uppercase">
                Passport No.
              </span>
              <span className="font-passport-mono text-2xl font-extrabold tracking-tight text-[#f2cf78]">
                #{player.playerCode}
              </span>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#564843]">
            Keep your 4-digit Passport No. handy for prize collection and recovery. Your booth visa clues stay sealed until you stamp in below.
          </p>
        </section>

        <section className="rounded-xl border-2 border-[#d4a843] bg-[#4d0d1b] p-4 text-[#fdfbf7] shadow-xs">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#f2cf78]" />
            <div className="min-w-0 flex-1">
              <p className="font-passport-mono text-[11px] font-bold tracking-widest text-[#f2cf78] uppercase">
                Return Terminal
              </p>
              <p className="mt-0.5 text-base font-extrabold text-white">
                {session.returnRoomLocation}
              </p>
              <p className="mt-1 text-sm text-[#f5e3b3]">
                Return by{" "}
                <span className="font-passport-mono font-bold text-white">
                  {formatClockTime(session.returnByAt)}
                </span>
                {session.hardPlayCutoffAt ? (
                  <>
                    {" "}
                    (quest cutoff{" "}
                    <span className="font-passport-mono font-bold text-[#f2cf78]">
                      {formatClockTime(session.hardPlayCutoffAt)}
                    </span>
                    )
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#c8bdaa] bg-[#fdfbf7]/95 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-[#6b1426]" />
              <div>
                <p className="text-sm font-bold text-[#1c1514]">
                  Your Quest Visa Window
                </p>
                <p className="text-xs text-[#564843]">
                  Starts counting the moment you stamp in
                </p>
              </div>
            </div>
            <span className="font-passport-mono text-xl font-extrabold text-[#6b1426]">
              {isBlocked
                ? "0 min"
                : formatDurationMinutesLabel(liveProjectedDurationMs)}
            </span>
          </div>
        </section>

        {liveStartWarningLevel === "soon" ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#d97706] bg-[#fef3c7] p-4 text-sm text-[#78350f]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
            <div>
              <p className="font-extrabold">
                Start soon for your full {session.playerDurationMinutes} minutes
              </p>
              <p className="mt-0.5">
                Start before{" "}
                <span className="font-passport-mono font-bold">
                  {formatClockTime(timerMeta.latestFullRunStartAt)}
                </span>{" "}
                so the room return cutoff does not shorten your run.
              </p>
            </div>
          </div>
        ) : null}

        {liveStartWarningLevel === "capped" ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#be123c] bg-[#ffe4e6] p-4 text-sm text-[#881337]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#be123c]" />
            <div>
              <p className="font-extrabold">Shortened run due to room cutoff</p>
              <p className="mt-0.5">
                If you start now, you will have{" "}
                <span className="font-passport-mono font-bold">
                  {formatDurationMinutesLabel(liveProjectedDurationMs)}
                </span>{" "}
                before the{" "}
                <span className="font-passport-mono font-bold">
                  {formatClockTime(session.hardPlayCutoffAt)}
                </span>{" "}
                cutoff.
              </p>
            </div>
          </div>
        ) : null}

        {isBlocked ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#c8bdaa] bg-[#f3ece0] p-4 text-sm text-[#564843]">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#6b1426]" />
            <div>
              <p className="font-extrabold text-[#1c1514]">
                Quest play cutoff has passed
              </p>
              <p className="mt-0.5">
                Please head back to {session.returnRoomLocation} and speak with a facilitator if you need help.
              </p>
            </div>
          </div>
        ) : null}

        {startError ? (
          <div className="rounded-xl border border-[#be123c] bg-[#ffe4e6] px-4 py-3 text-sm font-semibold text-[#881337]">
            {startError}
          </div>
        ) : null}

        <button
          type="button"
          disabled={isBlocked || actionLoading}
          onClick={() => setConfirmOpen(true)}
          className="passport-btn-primary flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-base font-extrabold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{actionLoading ? "Stamping In..." : "Stamp In · Start My Quest"}</span>
        </button>

        <ConfirmDialog
          open={confirmOpen}
          title="Stamp in and start your quest timer?"
          description={`Your personal countdown (${formatDurationMinutesLabel(liveProjectedDurationMs)}) will begin immediately and cannot be paused by you. Ready to explore SIT booths?`}
          confirmLabel="Yes, Stamp In Now"
          cancelLabel="Not Yet"
          loading={actionLoading}
          onConfirm={() => void handleConfirmStart()}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    </div>
  );
}
