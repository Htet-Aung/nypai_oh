"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { AdminSessionSummaryDTO, ProjectorStateDTO } from "@/types/api";
import { adminFetch, formatCountdown } from "@/components/admin/admin-fetch";

type ProjectorPayload = ProjectorStateDTO & { defaultPublicUrl: string };

const PUBLIC_URL_STORAGE_KEY = "dq_projector_public_url";

export function ProjectorDisplay() {
  const searchParams = useSearchParams();
  const initialSessionParam = searchParams.get("sessionId") || "latest";

  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionParam);
  const [sessionsList, setSessionsList] = useState<AdminSessionSummaryDTO[]>([]);
  const [state, setState] = useState<ProjectorPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [customPublicUrl, setCustomPublicUrl] = useState("");
  const [originFallback, setOriginFallback] = useState("http://localhost:3000");
  const [controlsOpen, setControlsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const clockOffsetRef = useRef(0);
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginFallback(window.location.origin);
      const saved = window.localStorage.getItem(PUBLIC_URL_STORAGE_KEY);
      if (saved) setCustomPublicUrl(saved);
    }

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const fetchSessionsList = useCallback(async () => {
    const res = await adminFetch<{ sessions: AdminSessionSummaryDTO[] }>(
      "/api/admin/sessions"
    );
    if (res.ok) {
      setSessionsList(res.data.sessions);
    }
  }, []);

  const fetchProjectorState = useCallback(async () => {
    const res = await adminFetch<ProjectorPayload>(
      `/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/projector`
    );
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setErrorMsg(null);
    clockOffsetRef.current = res.data.serverNow - Date.now();
    setState(res.data);

    if (res.data.session?.endsAt) {
      const rem = Math.max(0, res.data.session.endsAt - (Date.now() + clockOffsetRef.current));
      setRemainingMs(rem);
    } else {
      setRemainingMs(0);
    }
  }, [selectedSessionId]);

  useEffect(() => {
    void fetchSessionsList();
    void fetchProjectorState();

    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchProjectorState();
      }
    }, 2000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchProjectorState();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchProjectorState, fetchSessionsList]);

  useEffect(() => {
    const tick = setInterval(() => {
      const endsAt = state?.session?.endsAt;
      if (!endsAt) {
        setRemainingMs(0);
        return;
      }
      const serverNowApprox = Date.now() + clockOffsetRef.current;
      setRemainingMs(Math.max(0, endsAt - serverNowApprox));
    }, 250);

    return () => clearInterval(tick);
  }, [state?.session?.endsAt]);

  const effectiveBaseUrl = useMemo(() => {
    const raw =
      customPublicUrl.trim() || state?.defaultPublicUrl?.trim() || originFallback;
    return raw.replace(/\/+$/, "");
  }, [customPublicUrl, state?.defaultPublicUrl, originFallback]);

  const session = state?.session ?? null;
  const joinUrl = session
    ? `${effectiveBaseUrl}/?code=${encodeURIComponent(session.joinCode)}`
    : effectiveBaseUrl;

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  }

  const timerColorClass =
    remainingMs <= 3 * 60_000
      ? "text-rose-400 animate-pulse"
      : remainingMs <= 10 * 60_000
        ? "text-amber-300"
        : "text-white";

  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-slate-950 px-6 py-6 text-white sm:px-10 sm:py-8">
      {/* Subtle Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.18),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.14),transparent_45%)]"
      />

      {/* Top Header Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-500/20 px-3.5 py-1.5 text-sm font-bold uppercase tracking-wider text-indigo-200 ring-1 ring-indigo-400/30">
            NYP SIT Open House 2027
          </span>
          <h1 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {session ? session.name : "Discovery Quest"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void fetchSessionsList();
              setControlsOpen((v) => !v);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Controls
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-3 text-slate-200 hover:bg-slate-800"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Collapsible Controls Drawer */}
      {controlsOpen ? (
        <aside className="relative z-20 mt-4 rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-56 flex-1">
              <label
                htmlFor="projector-session-select"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Displayed Session
              </label>
              <select
                id="projector-session-select"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="latest">Auto-Pick Latest Active / Lobby Session</option>
                {sessionsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.joinCode}) — {s.status.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-64 flex-1">
              <label
                htmlFor="projector-public-url"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Public QR Base URL (e.g. Vercel URL, auto-detected if blank)
              </label>
              <input
                id="projector-public-url"
                type="url"
                value={customPublicUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomPublicUrl(val);
                  if (typeof window !== "undefined") {
                    window.localStorage.setItem(PUBLIC_URL_STORAGE_KEY, val);
                  }
                }}
                placeholder={state?.defaultPublicUrl || originFallback}
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
              <button
                type="button"
                onClick={() => setControlsOpen(false)}
                aria-label="Close controls"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      {/* Main Projector Stage */}
      <section className="relative z-10 my-auto py-6">
        {errorMsg ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-rose-500/40 bg-rose-950/50 p-6 text-center text-rose-200">
            <p className="text-lg font-bold">Projector Sync Issue</p>
            <p className="mt-1 text-sm">{errorMsg}</p>
          </div>
        ) : !session ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-10 text-center">
            <p className="text-2xl font-bold text-slate-200">No Session Found</p>
            <p className="mt-2 text-slate-400">
              Create or open a session in the Admin Dashboard to display the join QR code.
            </p>
          </div>
        ) : session.status === "lobby" || session.status === "draft" ? (
          /* MODE 1: LOBBY / PRE-START JOIN VIEW */
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[auto_1fr]">
            <div className="mx-auto rounded-3xl bg-white p-6 shadow-2xl ring-8 ring-white/10">
              <QRCodeSVG
                value={joinUrl}
                size={310}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>

            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30">
                <Clock className="h-4 w-4" aria-hidden="true" />
                {session.status === "draft"
                  ? "Draft Preview — Open Lobby Before Players Join"
                  : "Waiting Lobby Open — Scan QR to Join Now"}
              </div>

              <div>
                <p className="text-lg font-medium text-slate-300">Session Join Code</p>
                <p className="mt-1 font-mono text-6xl font-black tracking-[0.22em] text-white sm:text-8xl">
                  {session.joinCode}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Or visit on your phone browser
                </p>
                <p className="mt-1 break-all font-mono text-lg font-semibold text-indigo-300 sm:text-2xl">
                  {effectiveBaseUrl}
                </p>
              </div>

              <div className="inline-flex items-center gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-4">
                <Users className="h-9 w-9 text-emerald-400" aria-hidden="true" />
                <div className="text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Players in Lobby
                  </p>
                  <p className="text-4xl font-black text-white">
                    {state?.joinedCount ?? 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : session.status === "active" ? (
          /* MODE 2: ACTIVE COUNTDOWN & CAMPUS SOLVES */
          <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Quest Live — Explore All SIT Booths!
              </div>

              <div>
                <p className="text-lg font-medium uppercase tracking-widest text-slate-400">
                  Time Remaining
                </p>
                <p
                  className={`mt-2 font-mono text-[6.5rem] font-black leading-none tracking-tight sm:text-[9.5rem] ${timerColorClass}`}
                >
                  {formatCountdown(remainingMs)}
                </p>
              </div>

              <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-400">
                    <Users className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                    Participants Joined
                  </div>
                  <p className="mt-2 text-4xl font-black text-white">
                    {state?.joinedCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-400">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Total Clues Solved Across Campus
                  </div>
                  <p className="mt-2 text-4xl font-black text-emerald-400">
                    {state?.totalSolvedSubmissions ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Corner QR for Latecomers */}
            <div className="mx-auto flex flex-col items-center rounded-3xl border border-slate-800 bg-slate-900/90 p-5 text-center shadow-xl">
              <div className="rounded-2xl bg-white p-3">
                <QRCodeSVG
                  value={joinUrl}
                  size={170}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Latecomer Join Code
              </p>
              <p className="mt-0.5 font-mono text-3xl font-black tracking-widest text-white">
                {session.joinCode}
              </p>
            </div>
          </div>
        ) : (
          /* MODE 3: ENDED / LUCKY DRAW REDEMPTION CALLOUT */
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-rose-300 ring-1 ring-rose-400/30">
              Session Ended
            </div>
            <h2 className="text-6xl font-black tracking-tight text-white sm:text-8xl">
              TIME&apos;S UP!
            </h2>
            <p className="mx-auto max-w-2xl text-xl text-slate-300 sm:text-2xl">
              Head to the <strong className="text-emerald-400">Lucky Draw Booth</strong> and show your{" "}
              <strong className="text-white">4-Digit Player ID</strong> on your phone&apos;s Summary screen to claim your prize!
            </p>
            <div className="mx-auto inline-grid grid-cols-2 gap-6 rounded-2xl border border-slate-800 bg-slate-900/80 px-8 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Explorers
                </p>
                <p className="mt-1 text-3xl font-black text-white">
                  {state?.joinedCount ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Clues Solved
                </p>
                <p className="mt-1 text-3xl font-black text-emerald-400">
                  {state?.totalSolvedSubmissions ?? 0}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Footer Strip */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-4 text-xs text-slate-400">
        <span>Discovery Quest • School of Information Technology, Nanyang Polytechnic</span>
        <span>
          {session ? `Session Code: ${session.joinCode} • Duration: ${session.durationMinutes} mins` : ""}
        </span>
      </footer>
    </main>
  );
}
