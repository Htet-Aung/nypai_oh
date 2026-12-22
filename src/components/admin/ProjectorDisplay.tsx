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
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Particles } from "@/components/quest/QuestUi";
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
      ? "text-coral animate-pulse"
      : cutoffRemainingMs !== null && cutoffRemainingMs <= 10 * 60_000
        ? "text-amber"
        : "text-ink";

  return (
    <main className="dq relative flex min-h-dvh flex-col justify-between overflow-hidden px-6 py-6 sm:px-10 sm:py-8">
      <Particles />
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ClayIcon name="chest" size={52} className="shrink-0" />
          <div>
            <span className="pill text-gold">NYP SIT Open House 2027</span>
            <h1 className="font-display mt-1 text-xl font-bold tracking-wide text-ink sm:text-2xl">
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
            className="btn3d btn3d-ghost btn3d-sm gap-2 px-3.5 text-sm"
          >
            <SlidersHorizontal className="h-4 w-4 text-gold" aria-hidden="true" />
            Controls
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="btn3d btn3d-ghost btn-round"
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
        <aside className="clay relative z-20 mt-4 p-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-56 flex-1">
              <label
                htmlFor="projector-session-select"
                className="mb-1 block text-xs font-extrabold uppercase tracking-[0.12em] text-gold"
              >
                Displayed Session
              </label>
              <select
                id="projector-session-select"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="clay-field min-h-11 py-2 text-sm font-bold"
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
                className="mb-1 block text-xs font-extrabold uppercase tracking-[0.12em] text-gold"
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
                className="clay-field min-h-11 py-2 text-sm font-bold"
              />
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="btn3d btn3d-ghost btn3d-sm gap-1.5 px-3.5 text-sm"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
              <button
                type="button"
                onClick={() => setControlsOpen(false)}
                aria-label="Close controls"
                className="btn3d btn3d-ghost btn-round"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      <section className="relative z-10 my-auto py-6">
        {errorMsg ? (
          <div className="clay mx-auto max-w-xl border border-coral/60 p-6 text-center text-[#ffd6df]">
            <p className="font-display text-lg font-bold text-coral">Projector Sync Issue</p>
            <p className="mt-1 text-sm font-semibold">{errorMsg}</p>
          </div>
        ) : !session ? (
          <div className="clay mx-auto max-w-xl p-10 text-center">
            <div className="mx-auto mb-3 w-fit">
              <ClayIcon name="compass" size={76} />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              No Session Found
            </p>
            <p className="mt-2 font-semibold text-ink-soft">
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
            <div className="glow-gold mx-auto rounded-3xl bg-white p-6 shadow-2xl">
              <QRCodeSVG
                value={joinUrl}
                size={310}
                level="M"
                bgColor="#ffffff"
                fgColor="#0b1430"
              />
            </div>

            <div className="space-y-6 text-center lg:text-left">
              <div className="pill gap-2 px-4 py-1.5 text-sm uppercase tracking-wider text-gold">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Draft Preview — Activate Session Before Visitors Scan
              </div>

              <div>
                <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                  Room Code
                </p>
                <p className="dq-num mt-1 text-6xl font-bold tracking-[0.22em] text-gold drop-shadow-[0_4px_0_rgba(120,60,0,0.6)] sm:text-8xl">
                  {session.joinCode}
                </p>
              </div>

              <div className="clay-inset px-5 py-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gold">
                  Return Room
                </p>
                <p className="font-display mt-1 text-lg font-bold text-ink">
                  {session.returnRoomLocation}
                </p>
                <p className="dq-num mt-1 break-all text-sm font-semibold text-ink-muted">
                  {effectiveBaseUrl}
                </p>
              </div>
            </div>
          </div>
        ) : session.status === "active" ? (
          <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div className="space-y-6 text-center lg:text-left">
              <div className="pill gap-2 px-4 py-1.5 text-sm uppercase tracking-wider text-gold">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Scan QR Anytime • Start Your {session.playerDurationMinutes}-Min Quest When Ready
              </div>

              <div>
                <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-ink-soft">
                  {cutoffRemainingMs !== null
                    ? "Time Until Play Cutoff"
                    : "Personal Quest Time"}
                </p>
                <p
                  className={`dq-num mt-2 text-[5.5rem] font-bold leading-none tracking-tight sm:text-[8rem] ${cutoffColorClass}`}
                >
                  {cutoffRemainingMs !== null
                    ? formatCountdown(cutoffRemainingMs)
                    : `${String(session.playerDurationMinutes).padStart(2, "0")}:00`}
                </p>
              </div>

              <div className="clay px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-coral/20 shadow-[inset_0_2px_6px_rgba(0,0,0,0.4)]">
                      <MapPin className="h-5 w-5 text-coral" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-ink-muted">
                        Return Room
                      </p>
                      <p className="font-display text-lg font-bold text-ink">
                        {session.returnRoomLocation}
                      </p>
                    </div>
                  </div>
                  {session.returnByAt ? (
                    <div className="text-right">
                      <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-ink-muted">
                        Return By
                      </p>
                      <p className="dq-num text-2xl font-bold text-gold">
                        {formatTimeOnly(session.returnByAt)}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="clay-tile p-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink-soft">
                    <Users className="h-4 w-4 text-sky" aria-hidden="true" />
                    Joined
                  </div>
                  <p className="dq-num mt-1.5 text-3xl font-bold text-ink">
                    {telemetry?.totalPlayers ?? 0}
                  </p>
                </div>

                <div className="clay-tile p-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink-soft">
                    <Clock className="h-4 w-4 text-amber" aria-hidden="true" />
                    Ready
                  </div>
                  <p className="dq-num mt-1.5 text-3xl font-bold text-amber">
                    {telemetry?.notStartedCount ?? 0}
                  </p>
                </div>

                <div className="clay-tile p-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink-soft">
                    <Play className="h-4 w-4 text-mint" aria-hidden="true" />
                    Exploring
                  </div>
                  <p className="dq-num mt-1.5 text-3xl font-bold text-mint">
                    {telemetry?.runningCount ?? 0}
                  </p>
                </div>

                <div className="clay-tile p-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink-soft">
                    <Gamepad2 className="h-4 w-4 text-gold" aria-hidden="true" />
                    Party Arena
                  </div>
                  <p className="dq-num mt-1.5 text-3xl font-bold text-gold">
                    {telemetry?.inWaitingRoomCount ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="clay glow-gold mx-auto flex flex-col items-center p-6 text-center">
              <div className="rounded-2xl bg-white p-3.5 shadow-lg">
                <QRCodeSVG
                  value={joinUrl}
                  size={250}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0b1430"
                />
              </div>
              <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.16em] text-ink-muted">
                Room Code
              </p>
              <p className="dq-num mt-0.5 text-5xl font-bold tracking-widest text-gold drop-shadow-[0_3px_0_rgba(120,60,0,0.6)]">
                {session.joinCode}
              </p>
              <p className="dq-num mt-2 max-w-[240px] break-all text-xs font-semibold text-ink-muted">
                {effectiveBaseUrl}
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <div className="pill gap-2 px-4 py-1.5 text-sm uppercase tracking-wider text-gold">
              Session Ended
            </div>
            <div className="mx-auto w-fit">
              <ClayIcon name="trophy" size={108} />
            </div>
            <h2 className="font-display text-6xl font-bold tracking-tight text-ink sm:text-8xl">
              WELCOME BACK!
            </h2>
            <p className="mx-auto max-w-2xl text-xl font-semibold text-ink-soft sm:text-2xl">
              Please gather at{" "}
              <strong className="text-gold">{session.returnRoomLocation}</strong> and
              have your <strong className="text-ink">4-Digit Player ID</strong> ready on your
              phone&apos;s Prize Pass screen for prize awarding!
            </p>
            <div className="clay mx-auto inline-grid grid-cols-3 gap-6 px-8 py-5">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                  Total Joined
                </p>
                <p className="dq-num mt-1 text-3xl font-bold text-ink">
                  {telemetry?.totalPlayers ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                  Party Arena
                </p>
                <p className="dq-num mt-1 text-3xl font-bold text-gold">
                  {telemetry?.inWaitingRoomCount ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                  Claimed
                </p>
                <p className="dq-num mt-1 text-3xl font-bold text-mint">
                  {telemetry?.redeemedCount ?? 0}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs font-semibold text-ink-muted">
        <span>Discovery Quest • School of Information Technology, Nanyang Polytechnic</span>
        <span className="dq-num">
          {session
            ? `Code: ${session.joinCode} • Run: ${session.playerDurationMinutes}m • Return: ${session.returnRoomLocation}`
            : ""}
        </span>
      </footer>
    </main>
  );
}
