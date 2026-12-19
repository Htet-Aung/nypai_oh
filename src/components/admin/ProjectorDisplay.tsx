"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Gamepad2,
  MapPin,
  Maximize2,
  Minimize2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { AdminSessionSummaryDTO, ProjectorStateDTO } from "@/types/api";
import { PartyTvShell } from "@/components/party/PartyTvShell";
import { PassportCrest } from "@/components/player/PassportChrome";
import {
  adminFetch,
  formatCountdown,
  formatTimeOnly,
} from "@/components/admin/admin-fetch";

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
  const [tickNow, setTickNow] = useState(() => Date.now());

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
      setTickNow(Date.now() + clockOffsetRef.current);
    }, 250);
    return () => clearInterval(tick);
  }, []);

  const effectiveBaseUrl = useMemo(() => {
    const raw =
      customPublicUrl.trim() || state?.defaultPublicUrl?.trim() || originFallback;
    return raw.replace(/\/+$/, "");
  }, [customPublicUrl, state?.defaultPublicUrl, originFallback]);

  const session = state?.session ?? null;
  const telemetry = state?.telemetry;
  const activePartyGame = state?.activePartyGame ?? null;
  const partyEntries = state?.partyEntries ?? [];

  const joinUrl = session
    ? `${effectiveBaseUrl}/?code=${encodeURIComponent(session.joinCode)}`
    : effectiveBaseUrl;

  const cutoffRemainingMs =
    session?.hardPlayCutoffAt != null
      ? Math.max(0, session.hardPlayCutoffAt - tickNow)
      : null;

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  }

  const cutoffColorClass =
    cutoffRemainingMs !== null && cutoffRemainingMs <= 3 * 60_000
      ? "text-rose-400 animate-pulse"
      : cutoffRemainingMs !== null && cutoffRemainingMs <= 10 * 60_000
        ? "text-amber-300"
        : "text-white";

  return (
    <main className="passport-stage-bg font-passport-sans relative flex min-h-dvh flex-col justify-between overflow-hidden px-6 py-6 text-[#faf6f0] sm:px-10 sm:py-8">
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <PassportCrest className="h-11 w-11 shrink-0" />
          <div>
            <span className="font-passport-mono inline-block rounded-lg border border-[#d4a843]/50 bg-[#4a0c1b]/80 px-3 py-0.5 text-xs font-bold uppercase tracking-[0.16em] text-[#f2cf78]">
              NYP SIT Open House 2027
            </span>
            <h1 className="font-passport-display mt-1 text-xl font-bold tracking-wide text-[#faf6f0] sm:text-2xl">
              {session ? session.name : "Discovery Quest"}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void fetchSessionsList();
              setControlsOpen((v) => !v);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d4a843]/40 bg-[#3a0b19]/85 px-3.5 text-sm font-semibold text-[#faf6f0] hover:bg-[#4a0c1b]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#f2cf78]" aria-hidden="true" />
            Controls
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[#d4a843]/40 bg-[#3a0b19]/85 px-3 text-[#faf6f0] hover:bg-[#4a0c1b]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {controlsOpen ? (
        <aside className="relative z-20 mt-4 rounded-2xl border border-[#d4a843]/40 bg-[#2e0814]/95 p-4 shadow-2xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-56 flex-1">
              <label
                htmlFor="projector-session-select"
                className="font-passport-mono mb-1 block text-xs font-semibold uppercase tracking-wide text-[#f2cf78]"
              >
                Displayed Session
              </label>
              <select
                id="projector-session-select"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#d4a843]/40 bg-[#1e050d] px-3 text-sm text-[#faf6f0]"
              >
                <option value="latest">Auto-Pick Latest Active Session</option>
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
                className="font-passport-mono mb-1 block text-xs font-semibold uppercase tracking-wide text-[#f2cf78]"
              >
                Public QR Base URL (auto-detected if blank)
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
                className="min-h-11 w-full rounded-xl border border-[#d4a843]/40 bg-[#1e050d] px-3 text-sm text-[#faf6f0] placeholder:text-[#9c8e84]"
              />
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#d4a843]/40 bg-[#4a0c1b] px-3.5 text-sm font-semibold text-[#faf6f0] hover:bg-[#6b1426]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
              <button
                type="button"
                onClick={() => setControlsOpen(false)}
                aria-label="Close controls"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#d4a843]/40 bg-[#4a0c1b] text-[#faf6f0] hover:bg-[#6b1426]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      <section className="relative z-10 my-auto py-6">
        {errorMsg ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-rose-500/40 bg-rose-950/60 p-6 text-center text-rose-200">
            <p className="text-lg font-bold">Projector Sync Issue</p>
            <p className="mt-1 text-sm">{errorMsg}</p>
          </div>
        ) : !session ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-[#d4a843]/30 bg-[#2e0814]/80 p-10 text-center">
            <p className="font-passport-display text-2xl font-bold text-[#faf6f0]">
              No Session Found
            </p>
            <p className="mt-2 text-[#e6d7c3]">
              Create and activate a session in the Admin Dashboard to display the join QR code.
            </p>
          </div>
        ) : activePartyGame ? (
          <PartyTvShell
            session={session}
            telemetry={telemetry}
            activePartyGame={activePartyGame}
            partyEntries={partyEntries}
            serverNow={tickNow}
            joinUrl={joinUrl}
          />
        ) : session.status === "draft" ? (
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[auto_1fr]">
            <div className="mx-auto rounded-3xl border-2 border-[#d4a843] bg-[#fdfbf7] p-6 shadow-2xl">
              <QRCodeSVG
                value={joinUrl}
                size={310}
                level="M"
                bgColor="#fdfbf7"
                fgColor="#2a0912"
              />
            </div>

            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d4a843]/60 bg-[#4a0c1b]/80 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-[#f2cf78]">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Draft Preview — Activate Session Before Visitors Scan
              </div>

              <div>
                <p className="font-passport-mono text-sm font-semibold uppercase tracking-[0.16em] text-[#e6d7c3]">
                  Session Join Code
                </p>
                <p className="font-passport-mono mt-1 text-6xl font-black tracking-[0.22em] text-[#faf6f0] sm:text-8xl">
                  {session.joinCode}
                </p>
              </div>

              <div className="rounded-2xl border border-[#d4a843]/35 bg-[#2e0814]/85 px-5 py-4">
                <p className="font-passport-mono text-xs font-semibold uppercase tracking-wider text-[#f2cf78]">
                  Return Terminal Briefing
                </p>
                <p className="mt-1 text-lg font-bold text-[#faf6f0]">
                  {session.returnRoomLocation}
                </p>
                <p className="font-passport-mono mt-1 break-all text-sm text-[#f2cf78]/90">
                  {effectiveBaseUrl}
                </p>
              </div>
            </div>
          </div>
        ) : session.status === "active" ? (
          <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d4a843]/50 bg-[#4a0c1b]/80 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-[#f2cf78]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Scan QR Anytime • Start Your {session.playerDurationMinutes}-Min Quest When Ready
              </div>

              <div>
                <p className="font-passport-mono text-sm font-semibold uppercase tracking-[0.18em] text-[#e6d7c3]">
                  {cutoffRemainingMs !== null
                    ? "Time Until Hard Play Cutoff"
                    : "Staggered Personal Run Duration"}
                </p>
                <p
                  className={`font-passport-mono mt-2 text-[5.5rem] font-black leading-none tracking-tight sm:text-[8rem] ${cutoffColorClass}`}
                >
                  {cutoffRemainingMs !== null
                    ? formatCountdown(cutoffRemainingMs)
                    : `${String(session.playerDurationMinutes).padStart(2, "0")}:00`}
                </p>
              </div>

              <div className="rounded-2xl border border-[#d4a843]/40 bg-[#3a0b19]/85 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-left">
                    <MapPin className="h-5 w-5 shrink-0 text-[#f2cf78]" aria-hidden="true" />
                    <div>
                      <p className="font-passport-mono text-xs font-bold uppercase tracking-wider text-[#f2cf78]">
                        Return To Starting Terminal
                      </p>
                      <p className="text-lg font-bold text-[#faf6f0]">
                        {session.returnRoomLocation}
                      </p>
                    </div>
                  </div>
                  {session.returnByAt ? (
                    <div className="text-right">
                      <p className="font-passport-mono text-xs font-bold uppercase tracking-wider text-[#f2cf78]">
                        Return Deadline
                      </p>
                      <p className="font-passport-mono text-2xl font-black text-[#f2cf78]">
                        {formatTimeOnly(session.returnByAt)}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#d4a843]/30 bg-[#2e0814]/85 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6d7c3]">
                    <Users className="h-4 w-4 text-[#f2cf78]" aria-hidden="true" />
                    Joined
                  </div>
                  <p className="font-passport-mono mt-1.5 text-3xl font-black text-[#faf6f0]">
                    {telemetry?.totalPlayers ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#d4a843]/30 bg-[#2e0814]/85 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6d7c3]">
                    <Clock className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    Pre-Start
                  </div>
                  <p className="font-passport-mono mt-1.5 text-3xl font-black text-amber-300">
                    {telemetry?.notStartedCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#d4a843]/30 bg-[#2e0814]/85 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6d7c3]">
                    <Play className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    Exploring
                  </div>
                  <p className="font-passport-mono mt-1.5 text-3xl font-black text-emerald-300">
                    {telemetry?.runningCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#d4a843]/30 bg-[#2e0814]/85 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6d7c3]">
                    <Gamepad2 className="h-4 w-4 text-[#f2cf78]" aria-hidden="true" />
                    Lounge
                  </div>
                  <p className="font-passport-mono mt-1.5 text-3xl font-black text-[#f2cf78]">
                    {telemetry?.inWaitingRoomCount ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="mx-auto flex flex-col items-center rounded-3xl border-2 border-[#d4a843] bg-[#fdfbf7] p-6 text-center text-[#1c1514] shadow-2xl">
              <div className="rounded-2xl border border-[#e5dac7] bg-white p-3">
                <QRCodeSVG
                  value={joinUrl}
                  size={250}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#2a0912"
                />
              </div>
              <p className="font-passport-mono mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#8c6b32]">
                Session Join Code
              </p>
              <p className="font-passport-mono mt-0.5 text-5xl font-black tracking-widest text-[#6b1426]">
                {session.joinCode}
              </p>
              <p className="font-passport-mono mt-2 max-w-[240px] break-all text-xs text-[#6f615b]">
                {effectiveBaseUrl}
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#d4a843]/50 bg-[#4a0c1b]/80 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-[#f2cf78]">
              Session Ended
            </div>
            <h2 className="font-passport-display text-6xl font-black tracking-tight text-[#faf6f0] sm:text-8xl">
              WELCOME BACK!
            </h2>
            <p className="mx-auto max-w-2xl text-xl text-[#e6d7c3] sm:text-2xl">
              Please gather at{" "}
              <strong className="text-[#f2cf78]">{session.returnRoomLocation}</strong> and
              have your <strong className="text-white">4-Digit Passport ID</strong> ready on your
              phone&apos;s Return Pass screen for prize awarding!
            </p>
            <div className="mx-auto inline-grid grid-cols-3 gap-6 rounded-2xl border border-[#d4a843]/35 bg-[#2e0814]/85 px-8 py-5">
              <div>
                <p className="font-passport-mono text-xs font-semibold uppercase tracking-wider text-[#e6d7c3]">
                  Total Joined
                </p>
                <p className="font-passport-mono mt-1 text-3xl font-black text-[#faf6f0]">
                  {telemetry?.totalPlayers ?? 0}
                </p>
              </div>
              <div>
                <p className="font-passport-mono text-xs font-semibold uppercase tracking-wider text-[#e6d7c3]">
                  Lounge
                </p>
                <p className="font-passport-mono mt-1 text-3xl font-black text-[#f2cf78]">
                  {telemetry?.inWaitingRoomCount ?? 0}
                </p>
              </div>
              <div>
                <p className="font-passport-mono text-xs font-semibold uppercase tracking-wider text-[#e6d7c3]">
                  Redeemed
                </p>
                <p className="font-passport-mono mt-1 text-3xl font-black text-emerald-300">
                  {telemetry?.redeemedCount ?? 0}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#d4a843]/25 pt-4 text-xs text-[#e6d7c3]">
        <span>Discovery Quest • School of Information Technology, Nanyang Polytechnic</span>
        <span className="font-passport-mono">
          {session
            ? `Code: ${session.joinCode} • Run: ${session.playerDurationMinutes}m • Return: ${session.returnRoomLocation}`
            : ""}
        </span>
      </footer>
    </main>
  );
}
