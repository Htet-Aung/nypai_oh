"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Flame,
  Gamepad2,
  MapPin,
  Maximize2,
  Minimize2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { AdminSessionSummaryDTO, ProjectorStateDTO } from "@/types/api";
import type { DeathByAiPrompt } from "@/types/party-game";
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

  const returnRemainingMs =
    session?.returnByAt != null ? Math.max(0, session.returnByAt - tickNow) : null;

  const partyPhaseRemainingMs =
    activePartyGame?.currentRound?.phaseEndsAt != null
      ? Math.max(0, activePartyGame.currentRound.phaseEndsAt - tickNow)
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
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-slate-950 px-6 py-6 text-white sm:px-10 sm:py-8">

      {/* Top Header Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-blue-500/20 px-3.5 py-1.5 text-sm font-bold uppercase tracking-wider text-blue-200 ring-1 ring-blue-400/30">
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
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400"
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
              Create and activate a session in the Admin Dashboard to display the join QR code.
            </p>
          </div>
        ) : activePartyGame ? (
          /* PARTY GAME LIVE TV MODE */
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-500/40 bg-blue-950/50 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500 text-white">
                  <Gamepad2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                    Waiting-Room Party Arena • Round {activePartyGame.currentRoundNumber}
                  </p>
                  <h2 className="text-2xl font-black text-white">
                    {activePartyGame.title}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-center">
                  <p className="text-[11px] font-bold uppercase text-slate-400">Phase</p>
                  <p className="font-mono text-lg font-black uppercase text-emerald-400">
                    {activePartyGame.currentRound?.phase ?? "prompting"}
                  </p>
                </div>

                {partyPhaseRemainingMs !== null ? (
                  <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-center">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Timer</p>
                    <p className="font-mono text-2xl font-black text-amber-300">
                      {formatCountdown(partyPhaseRemainingMs)}
                    </p>
                  </div>
                ) : null}

                <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-center">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    In Room / Submissions
                  </p>
                  <p className="text-xl font-black text-white">
                    {telemetry?.inWaitingRoomCount ?? 0} /{" "}
                    {activePartyGame.currentRound?.submissionCount ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {activePartyGame.currentRound ? (
              <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                {/* Scenario & Outcomes */}
                <div className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-6">
                  {(() => {
                    const prompt = activePartyGame.currentRound.prompt as Partial<DeathByAiPrompt>;
                    return (
                      <>
                        <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-rose-300">
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                          {prompt.category || "SIT Crisis Scenario"}
                        </div>
                        <h3 className="text-3xl font-black text-white">
                          {prompt.title || "Survival Challenge"}
                        </h3>
                        <p className="text-xl leading-relaxed text-slate-200">
                          {prompt.scenario || "Submit your survival plan on /play/party!"}
                        </p>
                      </>
                    );
                  })()}

                  {activePartyGame.currentRound.phase === "reveal" ||
                  activePartyGame.currentRound.phase === "voting" ||
                  activePartyGame.currentRound.phase === "results" ? (
                    <div className="space-y-3 border-t border-slate-800 pt-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                        <Trophy className="h-4 w-4" aria-hidden="true" />
                        AI Survival Verdicts
                      </p>
                      <div className="grid gap-3">
                        {partyEntries.map((entry) => {
                          const verdict = entry.verdict as
                            | { survived?: boolean; headline?: string; story?: string }
                            | null;
                          const isWinner =
                            activePartyGame.currentRound?.results?.winnerEntryId === entry.id;
                          return (
                            <div
                              key={entry.id}
                              className={`rounded-2xl border p-4 ${
                                isWinner
                                  ? "border-amber-400 bg-amber-500/15"
                                  : verdict?.survived
                                    ? "border-emerald-500/40 bg-emerald-950/30"
                                    : "border-rose-500/40 bg-rose-950/30"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-white">
                                  #{entry.playerCode} {entry.nickname}
                                </span>
                                <div className="flex items-center gap-2">
                                  {entry.voteCount > 0 ? (
                                    <span className="rounded-full bg-blue-500/30 px-2.5 py-0.5 text-xs font-bold text-blue-200">
                                      {entry.voteCount} votes
                                    </span>
                                  ) : null}
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-black uppercase ${
                                      verdict?.survived
                                        ? "bg-emerald-500 text-slate-950"
                                        : "bg-rose-500 text-white"
                                    }`}
                                  >
                                    {verdict?.survived ? "SURVIVED" : "ELIMINATED"}
                                  </span>
                                </div>
                              </div>
                              {verdict?.headline ? (
                                <p className="mt-1 font-bold text-amber-200">
                                  {verdict.headline}
                                </p>
                              ) : null}
                              {verdict?.story ? (
                                <p className="mt-1 text-sm text-slate-200">{verdict.story}</p>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                      <p className="text-sm font-semibold text-blue-300">
                        Join on your phone at <span className="font-mono">/play/party</span>!
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {partyEntries.length} survival plan(s) locked in for Round{" "}
                        {activePartyGame.currentRoundNumber}.
                      </p>
                    </div>
                  )}
                </div>

                {/* Return Deadline & Room QR Sidebar */}
                <div className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Return Room
                      </p>
                      <p className="mt-1 text-base font-bold text-white">
                        {session.returnRoomLocation}
                      </p>
                    </div>
                    {returnRemainingMs !== null ? (
                      <div className="text-right">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Return By
                        </p>
                        <p className="font-mono text-2xl font-black text-emerald-400">
                          {formatTimeOnly(session.returnByAt)}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                    <div className="rounded-xl bg-white p-2.5">
                      <QRCodeSVG
                        value={joinUrl}
                        size={110}
                        level="M"
                        bgColor="#ffffff"
                        fgColor="#0f172a"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Room Join Code
                      </p>
                      <p className="font-mono text-4xl font-black tracking-widest text-white">
                        {session.joinCode}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {telemetry?.runningCount ?? 0} exploring •{" "}
                        {telemetry?.inWaitingRoomCount ?? 0} returned
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : session.status === "draft" ? (
          /* MODE 1: DRAFT PREVIEW */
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
                Draft Preview — Activate Session Before Visitors Scan
              </div>

              <div>
                <p className="text-lg font-medium text-slate-300">Session Join Code</p>
                <p className="mt-1 font-mono text-6xl font-black tracking-[0.22em] text-white sm:text-8xl">
                  {session.joinCode}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Return Room Briefing
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-300">
                  {session.returnRoomLocation}
                </p>
                <p className="mt-1 break-all font-mono text-sm text-blue-300">
                  {effectiveBaseUrl}
                </p>
              </div>
            </div>
          </div>
        ) : session.status === "active" ? (
          /* MODE 2: ACTIVE STAGGERED QUEST + RETURN CUTOFF BOARD */
          <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Scan QR Anytime • Start Your {session.playerDurationMinutes}-Min Quest When Ready
              </div>

              <div>
                <p className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                  {cutoffRemainingMs !== null
                    ? "Time Until Hard Play Cutoff"
                    : "Staggered Personal Run Duration"}
                </p>
                <p
                  className={`mt-2 font-mono text-[5.5rem] font-black leading-none tracking-tight sm:text-[8rem] ${cutoffColorClass}`}
                >
                  {cutoffRemainingMs !== null
                    ? formatCountdown(cutoffRemainingMs)
                    : `${String(session.playerDurationMinutes).padStart(2, "0")}:00`}
                </p>
              </div>

              <div className="rounded-2xl border border-blue-500/30 bg-blue-950/40 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-left">
                    <MapPin className="h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                        Return To Starting Room
                      </p>
                      <p className="text-lg font-bold text-white">
                        {session.returnRoomLocation}
                      </p>
                    </div>
                  </div>
                  {session.returnByAt ? (
                    <div className="text-right">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                        Return Deadline
                      </p>
                      <p className="font-mono text-2xl font-black text-amber-300">
                        {formatTimeOnly(session.returnByAt)}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <Users className="h-4 w-4 text-blue-400" aria-hidden="true" />
                    Joined
                  </div>
                  <p className="mt-1.5 text-3xl font-black text-white">
                    {telemetry?.totalPlayers ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    Pre-Start
                  </div>
                  <p className="mt-1.5 text-3xl font-black text-amber-300">
                    {telemetry?.notStartedCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <Play className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Exploring
                  </div>
                  <p className="mt-1.5 text-3xl font-black text-emerald-400">
                    {telemetry?.runningCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <Gamepad2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
                    Waiting Room
                  </div>
                  <p className="mt-1.5 text-3xl font-black text-blue-300">
                    {telemetry?.inWaitingRoomCount ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {/* Room Join QR */}
            <div className="mx-auto flex flex-col items-center rounded-3xl border border-slate-800 bg-slate-900/90 p-6 text-center shadow-xl">
              <div className="rounded-2xl bg-white p-4">
                <QRCodeSVG
                  value={joinUrl}
                  size={250}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Session Join Code
              </p>
              <p className="mt-0.5 font-mono text-5xl font-black tracking-widest text-white">
                {session.joinCode}
              </p>
              <p className="mt-2 max-w-[240px] break-all font-mono text-xs text-blue-300">
                {effectiveBaseUrl}
              </p>
            </div>
          </div>
        ) : (
          /* MODE 3: ENDED / PRIZE AWARDING */
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-rose-300 ring-1 ring-rose-400/30">
              Session Ended
            </div>
            <h2 className="text-6xl font-black tracking-tight text-white sm:text-8xl">
              WELCOME BACK!
            </h2>
            <p className="mx-auto max-w-2xl text-xl text-slate-300 sm:text-2xl">
              Please gather at{" "}
              <strong className="text-emerald-400">{session.returnRoomLocation}</strong> and
              have your <strong className="text-white">4-Digit Player ID</strong> ready on your
              phone&apos;s Summary screen for prize awarding!
            </p>
            <div className="mx-auto inline-grid grid-cols-3 gap-6 rounded-2xl border border-slate-800 bg-slate-900/80 px-8 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Joined
                </p>
                <p className="mt-1 text-3xl font-black text-white">
                  {telemetry?.totalPlayers ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Waiting Room
                </p>
                <p className="mt-1 text-3xl font-black text-blue-300">
                  {telemetry?.inWaitingRoomCount ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Redeemed
                </p>
                <p className="mt-1 text-3xl font-black text-emerald-400">
                  {telemetry?.redeemedCount ?? 0}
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
          {session
            ? `Code: ${session.joinCode} • Run: ${session.playerDurationMinutes}m • Return: ${session.returnRoomLocation}`
            : ""}
        </span>
      </footer>
    </main>
  );
}
