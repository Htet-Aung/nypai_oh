"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  Gamepad2,
  Loader2,
  Play,
  SkipForward,
  Sparkles,
  Square,
  Tv,
  Users,
} from "lucide-react";
import { adminFetch, formatCountdown } from "@/components/admin/admin-fetch";
import { listPartyGameDefinitions } from "@/modules/party-games/registry";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import type { PublicSessionDTO } from "@/types/api";
import type { ActivePartyGameSummaryDTO, PartyEntryDTO } from "@/types/party-game";

interface AdminPartyPayload {
  serverNow: number;
  session: PublicSessionDTO | null;
  sessions: PublicSessionDTO[];
  waitingCount: number;
  activeGame: ActivePartyGameSummaryDTO | null;
  entries: PartyEntryDTO[];
}

export function PartyControlPanel() {
  const games = useMemo(() => listPartyGameDefinitions(), []);
  const defaultGame = games[0]!;

  const [selectedSessionId, setSelectedSessionId] = useState("latest");
  const [data, setData] = useState<AdminPartyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [bonusPointsEnabled, setBonusPointsEnabled] = useState(false);
  const [bonusPointsPerWin, setBonusPointsPerWin] = useState(25);
  const [submitSeconds, setSubmitSeconds] = useState(50);
  const [voteSeconds, setVoteSeconds] = useState(30);
  const [customPrompt, setCustomPrompt] = useState("");
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchPartyState = useCallback(async () => {
    const query =
      selectedSessionId && selectedSessionId !== "latest"
        ? `?sessionId=${encodeURIComponent(selectedSessionId)}`
        : "";
    const res = await adminFetch<AdminPartyPayload>(`/api/admin/party${query}`);
    if (!res.ok) {
      setErrorMsg(res.message);
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    setClockOffsetMs(res.data.serverNow - Date.now());
    setData(res.data);
    setLoading(false);
  }, [selectedSessionId]);

  useEffect(() => {
    void fetchPartyState();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchPartyState();
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [fetchPartyState]);

  useEffect(() => {
    const tick = setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 250);
    return () => clearInterval(tick);
  }, [clockOffsetMs]);

  async function runAction(
    action: "start" | "advance" | "spotlight" | "next_round" | "end",
    extra?: { entryId?: string | null }
  ) {
    const sessionId = data?.session?.id;
    if (!sessionId || busyAction) return;

    setBusyAction(action);
    setErrorMsg(null);
    const res = await adminFetch<AdminPartyPayload>("/api/admin/party", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        action,
        gameSlug: data.activeGame?.gameSlug ?? defaultGame.slug,
        partyGameId: data.activeGame?.id,
        entryId: extra?.entryId,
        customPrompt: customPrompt.trim() || undefined,
        config:
          action === "start"
            ? {
                bonusPointsEnabled,
                bonusPointsPerWin,
                submitSeconds,
                voteSeconds,
              }
            : undefined,
      }),
    });
    setBusyAction(null);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    if (action === "start" || action === "next_round") {
      setCustomPrompt("");
    }
    setClockOffsetMs(res.data.serverNow - Date.now());
    setData(res.data);
  }

  const session = data?.session ?? null;
  const activeGame = data?.activeGame ?? null;
  const round = activeGame?.currentRound ?? null;
  const entries = data?.entries ?? [];
  const prompt = round ? parseDeathByAiPrompt(round.prompt) : null;
  const phaseRemainingMs =
    round?.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - nowMs) : null;

  const advanceLabel = (() => {
    if (!round) return "Advance Phase";
    switch (round.phase) {
      case "prompting":
        return "Open Submissions";
      case "submitting":
        return "Close & Judge with Gemini AI";
      case "judging":
        return "Retry AI Judging";
      case "reveal":
        return "Open Crowd Voting";
      case "voting":
        return "Reveal Round Winner";
      case "results":
        return "Round Finished";
    }
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Waiting-Room Party Arena
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Run interactive TV + phone games for returning visitors without penalizing quest scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select session"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
          >
            <option value="latest">Auto-Pick Active Session</option>
            {(data?.sessions ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.joinCode})
              </option>
            ))}
          </select>

          <Link
            href={
              session
                ? `/admin/projector?sessionId=${encodeURIComponent(session.id)}`
                : "/admin/projector"
            }
            target="_blank"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <Tv className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Open Room TV
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {errorMsg}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
          Loading waiting-room status...
        </div>
      ) : !session ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-bold text-slate-900">No Session Available</p>
          <p className="mt-1 text-sm text-slate-600">
            Create a session in Sessions &amp; Timer before launching a party game.
          </p>
        </div>
      ) : (
        <>
          {/* Live Waiting-Room Telemetry Strip */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Users className="h-4 w-4 text-blue-600" aria-hidden="true" />
                In Waiting Room
              </div>
              <p className="mt-1 font-mono text-3xl font-black tabular-nums text-slate-900">
                {data?.waitingCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {defaultGame.recommendedPlayersLabel}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Gamepad2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Arena Status
              </div>
              <p className="mt-1 text-xl font-black text-slate-900">
                {activeGame ? `Live · Round ${activeGame.currentRoundNumber}` : "Idle"}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {round ? `Phase: ${round.phase.toUpperCase()}` : "TV showing Join QR & Cutoff"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
                Round Submissions / Timer
              </div>
              <p className="mt-1 font-mono text-3xl font-black tabular-nums text-slate-900">
                {round ? `${round.submissionCount}` : "—"}
                {phaseRemainingMs !== null ? (
                  <span className="ml-3 text-xl text-amber-600">
                    {formatCountdown(phaseRemainingMs)}
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Bonus points:{" "}
                {activeGame
                  ? activeGame.config.bonusPointsEnabled
                    ? `+${activeGame.config.bonusPointsPerWin} pts/win`
                    : "Off (Just for fun)"
                  : bonusPointsEnabled
                    ? `+${bonusPointsPerWin} pts/win`
                    : "Off (Default)"}
              </p>
            </div>
          </div>

          {/* Launch Panel (when idle) */}
          {!activeGame ? (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Flame className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">{defaultGame.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{defaultGame.description}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <span className="block text-sm font-bold text-slate-900">
                      Award Waiting-Room Bonus Points
                    </span>
                    <span className="block text-xs text-slate-600">
                      Off by default. Winner earns +{bonusPointsPerWin} quest bonus pts when enabled.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={bonusPointsEnabled}
                    onChange={(e) => setBonusPointsEnabled(e.target.checked)}
                    className="h-5 w-5 rounded border-slate-300 text-blue-600"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Submit (s)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={180}
                      value={submitSeconds}
                      onChange={(e) => setSubmitSeconds(Number(e.target.value) || 50)}
                      className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Vote (s)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={120}
                      value={voteSeconds}
                      onChange={(e) => setVoteSeconds(Number(e.target.value) || 30)}
                      className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Win Bonus
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      disabled={!bonusPointsEnabled}
                      value={bonusPointsPerWin}
                      onChange={(e) => setBonusPointsPerWin(Number(e.target.value) || 25)}
                      className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-semibold disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-party-prompt"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                >
                  Optional Custom Crisis Prompt (leave blank for curated NYP SIT scenario)
                </label>
                <input
                  id="custom-party-prompt"
                  type="text"
                  maxLength={280}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="e.g., The SIT auditorium mic turns into a karaoke boss..."
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
                />
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction("start")}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
              >
                {busyAction === "start" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                Launch Death by AI on Room TV
              </button>
            </section>
          ) : (
            /* Live Round Controls */
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Round {activeGame.currentRoundNumber}: {prompt?.title ?? "Active Round"}
                  </h2>
                  <p className="mt-1 max-w-3xl text-sm text-slate-600">
                    {prompt?.scenario}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {round && round.phase !== "results" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void runAction("advance")}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {busyAction === "advance" ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <SkipForward className="h-4 w-4" aria-hidden="true" />
                      )}
                      {advanceLabel}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction("next_round")}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Next Round
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction("end")}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-sm font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    End Party Game
                  </button>
                </div>
              </div>

              {/* Next Round Custom Prompt */}
              <div>
                <label
                  htmlFor="next-round-custom-prompt"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                >
                  Optional Custom Prompt for Next Round
                </label>
                <input
                  id="next-round-custom-prompt"
                  type="text"
                  maxLength={280}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Leave blank to auto-pick an unused SIT crisis scenario"
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
                />
              </div>

              {/* Entries & Spotlight Selector */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Submitted Survival Plans ({entries.length})
                </h3>
                {entries.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                    No plans submitted yet. Visitors join at <span className="font-mono">/play/party</span>.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {entries.map((entry) => {
                      const plan = parseDeathByAiPayload(entry.payload);
                      const verdict = parseDeathByAiVerdict(entry.verdict);
                      const isSpotlit = round?.results.spotlightEntryId === entry.id;
                      return (
                        <div
                          key={entry.id}
                          className={`rounded-xl border p-3.5 ${
                            isSpotlit
                              ? "border-amber-400 bg-amber-50"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              #{entry.playerCode} {entry.nickname}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {verdict ? (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                                    verdict.survived
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-rose-100 text-rose-800"
                                  }`}
                                >
                                  {verdict.survived ? "Survived" : "Out"}
                                </span>
                              ) : null}
                              {round?.phase === "reveal" ? (
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    void runAction("spotlight", { entryId: entry.id })
                                  }
                                  className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                                    isSpotlit
                                      ? "bg-amber-500 text-white"
                                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {isSpotlit ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : null}
                                  {isSpotlit ? "On TV" : "Spotlight"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                          {plan ? (
                            <p className="mt-1.5 text-xs text-slate-700">
                              &ldquo;{plan.survivalPlan}&rdquo;
                            </p>
                          ) : null}
                          {verdict ? (
                            <p className="mt-1 text-xs font-medium text-slate-600">
                              {verdict.headline} · {entry.voteCount} vote
                              {entry.voteCount === 1 ? "" : "s"}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
