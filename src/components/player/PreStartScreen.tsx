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
    <div className="mx-auto max-w-md space-y-5 px-4 py-6">
      {/* Player Identity Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-slate-600">
              {session.name}
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-950">
              Ready, {player.nickname}?
            </h1>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-right">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
              Player ID
            </span>
            <span className="text-2xl font-extrabold tracking-tight text-indigo-950 tabular-nums">
              #{player.playerCode}
            </span>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          Keep your 4-digit Player ID handy for prize collection and recovery. Your booth clues stay hidden until you tap Start.
        </p>
      </section>

      {/* Return Room & Cutoff Banner */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-xs">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/75">
              Return Room
            </p>
            <p className="mt-0.5 text-base font-bold text-white">
              {session.returnRoomLocation}
            </p>
            <p className="mt-1 text-sm text-white/85">
              Return by{" "}
              <span className="font-bold text-white tabular-nums">
                {formatClockTime(session.returnByAt)}
              </span>
              {session.hardPlayCutoffAt ? (
                <>
                  {" "}
                  (quest cutoff{" "}
                  <span className="font-semibold text-amber-300 tabular-nums">
                    {formatClockTime(session.hardPlayCutoffAt)}
                  </span>
                  )
                </>
              ) : null}
            </p>
          </div>
        </div>
      </section>

      {/* Projected Personal Duration */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-indigo-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Your Quest Time
              </p>
              <p className="text-xs text-slate-600">
                Starts counting the moment you tap Start
              </p>
            </div>
          </div>
          <span className="text-xl font-extrabold text-slate-950 tabular-nums">
            {isBlocked
              ? "0 min"
              : formatDurationMinutesLabel(liveProjectedDurationMs)}
          </span>
        </div>
      </section>

      {/* Dynamic Start Warning Banner */}
      {liveStartWarningLevel === "soon" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Start soon for your full {session.playerDurationMinutes} minutes</p>
            <p className="mt-0.5 text-amber-900">
              Start before{" "}
              <span className="font-semibold tabular-nums">
                {formatClockTime(timerMeta.latestFullRunStartAt)}
              </span>{" "}
              so the room return cutoff doesn&apos;t shorten your run.
            </p>
          </div>
        </div>
      ) : null}

      {liveStartWarningLevel === "capped" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Shortened run due to room cutoff</p>
            <p className="mt-0.5 text-rose-900">
              If you start now, you&apos;ll have{" "}
              <span className="font-bold tabular-nums">
                {formatDurationMinutesLabel(liveProjectedDurationMs)}
              </span>{" "}
              before the{" "}
              <span className="font-semibold tabular-nums">
                {formatClockTime(session.hardPlayCutoffAt)}
              </span>{" "}
              cutoff.
            </p>
          </div>
        </div>
      ) : null}

      {isBlocked ? (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-800">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
          <div>
            <p className="font-bold text-slate-950">Quest play cutoff has passed</p>
            <p className="mt-0.5">
              Please head back to {session.returnRoomLocation} and speak with a facilitator if you need help.
            </p>
          </div>
        </div>
      ) : null}

      {startError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {startError}
        </div>
      ) : null}

      {/* Primary Start CTA */}
      <button
        type="button"
        disabled={isBlocked || actionLoading}
        onClick={() => setConfirmOpen(true)}
        className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Play className="h-5 w-5 fill-current" />
        <span>{actionLoading ? "Starting..." : "Start My Quest"}</span>
      </button>

      <ConfirmDialog
        open={confirmOpen}
        title="Start your quest timer?"
        description={`Your personal countdown (${formatDurationMinutesLabel(liveProjectedDurationMs)}) will begin immediately and cannot be paused by you. Ready to explore SIT booths?`}
        confirmLabel="Yes, Start Now"
        cancelLabel="Not Yet"
        loading={actionLoading}
        onConfirm={() => void handleConfirmStart()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
