"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  Shuffle,
  SkipForward,
  Sparkles,
  Square,
  Tv,
  Users,
} from "lucide-react";
import { adminFetch, formatCountdown } from "@/components/admin/admin-fetch";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { CenterState, Notice, Particles } from "@/components/quest/QuestUi";
import { DEATH_BY_AI_PROMPTS } from "@/modules/party-games/death-by-ai/prompts";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import {
  PARTY_PHASE_FLOW,
  getPartyPhaseStep,
  type AdminPartyPayloadDTO,
} from "@/modules/party-games/phase-flow";
import {
  getPartyGameDefinition,
  listPartyGameDefinitions,
} from "@/modules/party-games/registry";
import type { ComponentType } from "react";
import type {
  ActivePartyGameSummaryDTO,
  PartyEntryDTO,
  PartyTvProps,
} from "@/types/party-game";

const VIRTUAL_STAGE_WIDTH = 1280;

function ScaledStagePreview({
  sessionId,
  game,
  entries,
  waitingCount,
  serverNow,
  TvView,
}: {
  sessionId: string;
  game: ActivePartyGameSummaryDTO;
  entries: PartyEntryDTO[];
  waitingCount: number;
  serverNow: number;
  TvView: ComponentType<PartyTvProps> | null;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameWidth, setFrameWidth] = useState(340);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;

    const update = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0) {
        setFrameWidth(nextWidth);
      }
    };

    update();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = frameWidth / VIRTUAL_STAGE_WIDTH;

  return (
    <div
      ref={frameRef}
      className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-white/15 bg-night-950/80"
      aria-label="Live Big Screen preview"
    >
      {TvView ? (
        <div
          className="pointer-events-none select-none p-6"
          style={{
            width: `${VIRTUAL_STAGE_WIDTH}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <TvView
            sessionId={sessionId}
            game={game}
            entries={entries}
            waitingCount={waitingCount}
            serverNow={serverNow}
          />
        </div>
      ) : (
        <div className="flex h-full flex-col items-center justify-center p-4 text-center">
          <p className="font-display text-sm font-bold text-ink">{game.title}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Preview unavailable for this game module.
          </p>
        </div>
      )}
    </div>
  );
}

function ScenarioPicker({
  selectedPromptId,
  customPrompt,
  usedPromptIds = [],
  inputId,
  label,
  onSelectPrompt,
  onChangeCustomPrompt,
}: {
  selectedPromptId: string | null;
  customPrompt: string;
  usedPromptIds?: string[];
  inputId: string;
  label: string;
  onSelectPrompt: (promptId: string | null) => void;
  onChangeCustomPrompt: (value: string) => void;
}) {
  const usedSet = useMemo(() => new Set(usedPromptIds), [usedPromptIds]);
  const trimmedCustom = customPrompt.trim();
  const isCustomTooShort = trimmedCustom.length > 0 && trimmedCustom.length < 6;
  const isAutoRandom = selectedPromptId === null && trimmedCustom === "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
          {label}
        </p>
        <button
          type="button"
          onClick={() => onSelectPrompt(null)}
          aria-pressed={isAutoRandom}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition ${
            isAutoRandom
              ? "border-gold bg-gold/20 text-gold shadow-[0_0_16px_rgba(255,207,63,0.25)]"
              : "border-white/15 bg-night-850/80 text-ink-soft hover:border-white/30 hover:text-ink"
          }`}
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          Auto random
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {DEATH_BY_AI_PROMPTS.map((item) => {
          const isSelected = selectedPromptId === item.id;
          const isPlayed = usedSet.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.id)}
              aria-pressed={isSelected}
              className={`clay-inset flex min-h-14 flex-col items-start justify-between gap-1 px-3.5 py-2.5 text-left transition ${
                isSelected
                  ? "glow-gold text-ink"
                  : "hover:border-white/25 hover:bg-night-800/70"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-[10px] font-extrabold uppercase tracking-wider text-sky">
                  {item.category ?? "SIT Crisis"}
                </span>
                {isPlayed ? (
                  <span className="pill shrink-0 px-2 py-0.5 text-[10px] text-mint">
                    Played
                  </span>
                ) : null}
              </div>
              <span className="line-clamp-1 text-sm font-bold text-ink">
                {item.title}
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-ink-muted"
        >
          Optional Custom Crisis
        </label>
        <input
          id={inputId}
          type="text"
          maxLength={280}
          value={customPrompt}
          onChange={(e) => onChangeCustomPrompt(e.target.value)}
          placeholder="Or type a live room crisis (min 6 chars)..."
          aria-invalid={isCustomTooShort || undefined}
          className="clay-field"
        />
        {isCustomTooShort ? (
          <p className="mt-1.5 text-xs font-bold text-amber">
            Enter at least 6 characters, or clear this field to use a scenario.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PlaygroundDashboard() {
  const games = useMemo(() => listPartyGameDefinitions(), []);
  const defaultGame = games[0]!;

  const [selectedSessionId, setSelectedSessionId] = useState("latest");
  const [selectedGameSlug, setSelectedGameSlug] = useState(defaultGame.slug);
  const [data, setData] = useState<AdminPartyPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [bonusPointsEnabled, setBonusPointsEnabled] = useState(false);
  const [bonusPointsDraft, setBonusPointsDraft] = useState("25");
  const [submitSecondsDraft, setSubmitSecondsDraft] = useState("50");
  const [voteSecondsDraft, setVoteSecondsDraft] = useState("30");
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [nextRoundPickerOpen, setNextRoundPickerOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const requestSeqRef = useRef(0);

  const clampDraft = (raw: string, min: number, max: number, fallback: number) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  };

  const bonusPointsPerWin = clampDraft(bonusPointsDraft, 0, 500, 25);
  const submitSeconds = clampDraft(submitSecondsDraft, 15, 180, 50);
  const voteSeconds = clampDraft(voteSecondsDraft, 10, 120, 30);

  const fetchPartyState = useCallback(
    async (manual = false) => {
      const seq = ++requestSeqRef.current;
      if (manual) {
        setRefreshing(true);
      }
      const query =
        selectedSessionId && selectedSessionId !== "latest"
          ? `?sessionId=${encodeURIComponent(selectedSessionId)}`
          : "";
      const res = await adminFetch<AdminPartyPayloadDTO>(`/api/admin/party${query}`);
      if (seq !== requestSeqRef.current) return;
      if (manual) {
        setRefreshing(false);
      }
      if (!res.ok) {
        setErrorMsg(res.message);
        setLoading(false);
        return;
      }
      setErrorMsg(null);
      setClockOffsetMs(res.data.serverNow - Date.now());
      setData(res.data);
      setLoading(false);
    },
    [selectedSessionId]
  );

  useEffect(() => {
    void fetchPartyState();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchPartyState();
      }
    }, 2000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchPartyState();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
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

    const seq = ++requestSeqRef.current;
    setBusyAction(action);
    setErrorMsg(null);
    const trimmedCustom = customPrompt.trim();
    const res = await adminFetch<AdminPartyPayloadDTO>("/api/admin/party", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        action,
        gameSlug: data.activeGame?.gameSlug ?? selectedGameSlug,
        partyGameId: data.activeGame?.id,
        entryId: extra?.entryId,
        customPrompt:
          action === "start" || action === "next_round"
            ? trimmedCustom || undefined
            : undefined,
        promptId:
          (action === "start" || action === "next_round") &&
          trimmedCustom.length === 0 &&
          selectedPromptId
            ? selectedPromptId
            : undefined,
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
    if (seq !== requestSeqRef.current) return;

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    if (action === "start" || action === "next_round") {
      setCustomPrompt("");
      setSelectedPromptId(null);
      setNextRoundPickerOpen(false);
    }
    setClockOffsetMs(res.data.serverNow - Date.now());
    setData(res.data);
  }

  function handleSelectPrompt(promptId: string | null) {
    setSelectedPromptId(promptId);
    setCustomPrompt("");
  }

  function handleCustomPromptChange(value: string) {
    setCustomPrompt(value);
    if (value.trim().length > 0) {
      setSelectedPromptId(null);
    }
  }

  const session = data?.session ?? null;
  const activeGame = data?.activeGame ?? null;
  const round = activeGame?.currentRound ?? null;
  const entries = data?.entries ?? [];
  const waitingPlayers = data?.waitingPlayers ?? [];
  const usedPromptIds = data?.usedPromptIds ?? [];
  const selectedGame =
    games.find((g) => g.slug === selectedGameSlug) ?? defaultGame;
  const activeGameDef = activeGame
    ? getPartyGameDefinition(activeGame.gameSlug)
    : selectedGame;
  const isCustomTooShort =
    customPrompt.trim().length > 0 && customPrompt.trim().length < 6;
  const prompt = round ? parseDeathByAiPrompt(round.prompt) : null;
  const currentStep = round ? getPartyPhaseStep(round.phase) : null;
  const phaseRemainingMs =
    round?.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - nowMs) : null;
  const isUrgent = phaseRemainingMs !== null && phaseRemainingMs <= 10_000;

  function cycleSpotlight(direction: -1 | 1) {
    if (!round || entries.length <= 1) return;
    const currentIndex = entries.findIndex(
      (e) => e.id === round.results.spotlightEntryId
    );
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const nextIndex = (baseIndex + direction + entries.length) % entries.length;
    const target = entries[nextIndex];
    if (target) {
      void runAction("spotlight", { entryId: target.id });
    }
  }

  const projectorHref = session
    ? `/admin/projector?sessionId=${encodeURIComponent(session.id)}`
    : "/admin/projector";

  if (loading && !data) {
    return (
      <div className="dq">
        <Particles />
        <CenterState icon="flame" title="Opening Playground..." loading>
          Syncing live Party Arena state for staff.
        </CenterState>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="dq">
        <Particles />
        <CenterState
          icon="owl"
          title="Could Not Load Playground"
          actions={
            <>
              <button
                type="button"
                onClick={() => void fetchPartyState(true)}
                className="btn3d btn3d-gold w-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
              <Link href="/admin" className="btn3d btn3d-ghost w-full">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Admin Console
              </Link>
            </>
          }
        >
          {errorMsg ?? "Check your staff session and try again."}
        </CenterState>
      </div>
    );
  }

  return (
    <div className="dq min-h-dvh">
      <Particles />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
        <header className="glass mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[26px] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3">
              <ClayIcon name="flame" size={40} className="shrink-0" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                    Playground
                  </h1>
                  <span className="pill text-gold">Host Console</span>
                </div>
                <p className="text-xs font-semibold text-ink-muted">
                  Live Party Arena control for NYP SIT Open House staff
                </p>
              </div>
            </div>

            <select
              aria-label="Select session"
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="clay-field min-h-11 w-auto min-w-[210px] py-2 text-sm font-bold"
            >
              <option value="latest" className="bg-night-900 text-ink">
                Auto-Pick Active Session
              </option>
              {(data?.sessions ?? []).map((s) => (
                <option key={s.id} value={s.id} className="bg-night-900 text-ink">
                  {s.name} ({s.joinCode})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={projectorHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn3d btn3d-sm btn3d-gold"
            >
              <Tv className="h-4 w-4" aria-hidden="true" />
              Open Big Screen
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            <Link href="/admin" className="btn3d btn3d-sm btn3d-ghost">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Admin Console
            </Link>

            <button
              type="button"
              onClick={() => void fetchPartyState(true)}
              disabled={refreshing}
              aria-label="Refresh"
              className="btn3d btn-round btn3d-ghost"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        {errorMsg ? (
          <Notice tone="danger" role="alert" className="mb-6">
            {errorMsg}
          </Notice>
        ) : null}

        {!session ? (
          <CenterState
            icon="compass"
            title="No Session Available"
            actions={
              <Link href="/admin" className="btn3d btn3d-gold w-full">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go to Admin Console
              </Link>
            }
          >
            Create or activate a session before hosting games in the Party Arena.
          </CenterState>
        ) : (
          <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
            <main className="min-w-0 space-y-6">
              {!activeGame ? (
                <section className="clay space-y-6 p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-ink">
                        Launch a Party Game
                      </h2>
                      <p className="mt-1 text-sm font-semibold text-ink-soft">
                        Pick a game and scenario for visitors waiting in the Return room.
                      </p>
                    </div>
                    <span className="pill text-sky">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {selectedGame.recommendedPlayersLabel}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {games.map((gameDef) => {
                      const isSelected = gameDef.slug === selectedGame.slug;
                      return (
                        <button
                          key={gameDef.slug}
                          type="button"
                          onClick={() => setSelectedGameSlug(gameDef.slug)}
                          aria-pressed={isSelected}
                          className={`clay-tile flex min-h-24 flex-col items-start gap-2 p-4 text-left transition ${
                            isSelected ? "glow-gold" : "hover:brightness-105"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
                              <Gamepad2 className="h-5 w-5 text-gold" aria-hidden="true" />
                              {gameDef.title}
                            </span>
                            {isSelected ? (
                              <span className="pill text-gold">Selected</span>
                            ) : null}
                          </div>
                          <p className="text-xs font-semibold leading-relaxed text-ink-soft">
                            {gameDef.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
                    <label className="clay-inset flex min-h-14 cursor-pointer items-center justify-between gap-4 px-4 py-3">
                      <div>
                        <span className="block text-sm font-bold text-ink">
                          Bonus Points
                        </span>
                        <span className="block text-xs font-semibold text-ink-muted">
                          Off by default. Round winner earns +{bonusPointsPerWin} bonus pts when enabled.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={bonusPointsEnabled}
                        onChange={(e) => setBonusPointsEnabled(e.target.checked)}
                        className="h-5 w-5 shrink-0 accent-[#ffcf3f]"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor="submit-seconds"
                          className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-ink-muted"
                        >
                          Submit (s)
                        </label>
                        <input
                          id="submit-seconds"
                          type="number"
                          min={15}
                          max={180}
                          value={submitSecondsDraft}
                          onChange={(e) => setSubmitSecondsDraft(e.target.value)}
                          onBlur={() => setSubmitSecondsDraft(String(submitSeconds))}
                          className="clay-field min-h-11 px-3 py-2 text-center font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="vote-seconds"
                          className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-ink-muted"
                        >
                          Vote (s)
                        </label>
                        <input
                          id="vote-seconds"
                          type="number"
                          min={10}
                          max={120}
                          value={voteSecondsDraft}
                          onChange={(e) => setVoteSecondsDraft(e.target.value)}
                          onBlur={() => setVoteSecondsDraft(String(voteSeconds))}
                          className="clay-field min-h-11 px-3 py-2 text-center font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="win-bonus"
                          className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-ink-muted"
                        >
                          Win Bonus
                        </label>
                        <input
                          id="win-bonus"
                          type="number"
                          min={0}
                          max={500}
                          disabled={!bonusPointsEnabled}
                          value={bonusPointsDraft}
                          onChange={(e) => setBonusPointsDraft(e.target.value)}
                          onBlur={() => setBonusPointsDraft(String(bonusPointsPerWin))}
                          className="clay-field min-h-11 px-3 py-2 text-center font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {selectedGame.slug === "death_by_ai" ? (
                    <ScenarioPicker
                      selectedPromptId={selectedPromptId}
                      customPrompt={customPrompt}
                      inputId="playground-custom-crisis"
                      label="Curated Scenario Picker"
                      onSelectPrompt={handleSelectPrompt}
                      onChangeCustomPrompt={handleCustomPromptChange}
                    />
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                    <p className="text-xs font-semibold text-ink-muted">
                      Launch works with any crowd size, even 0 players during rehearsal.
                    </p>
                    <button
                      type="button"
                      disabled={busyAction !== null || isCustomTooShort}
                      onClick={() => void runAction("start")}
                      className="btn3d btn3d-gold btn-shine min-h-12 px-7 text-base"
                    >
                      {busyAction === "start" ? (
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Play className="h-5 w-5" aria-hidden="true" />
                      )}
                      Launch on Big Screen
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <section className="clay space-y-5 p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="pill text-mint">
                            LIVE · Round {activeGame.currentRoundNumber}
                          </span>
                          <span className="pill text-gold">
                            {activeGame.config.bonusPointsEnabled
                              ? `+${activeGame.config.bonusPointsPerWin} bonus pts`
                              : "Just for fun"}
                          </span>
                        </div>
                        <h2 className="font-display mt-2 text-2xl font-bold text-ink">
                          {prompt?.title ?? activeGame.title}
                        </h2>
                        {prompt?.scenario ? (
                          <p className="mt-1 max-w-3xl text-sm font-semibold leading-relaxed text-ink-soft">
                            {prompt.scenario}
                          </p>
                        ) : null}
                      </div>

                      {phaseRemainingMs !== null ? (
                        <div
                          className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 ${
                            isUrgent
                              ? "dq-urgent bg-coral text-white shadow-[0_0_24px_rgba(255,93,125,0.45)]"
                              : "clay-inset text-gold"
                          }`}
                        >
                          <Clock className="h-5 w-5" aria-hidden="true" />
                          <span className="dq-num text-2xl font-bold">
                            {formatCountdown(phaseRemainingMs)}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    {currentStep ? (
                      <div className="space-y-3">
                        <ol
                          aria-label="Round phase progress"
                          className="grid grid-cols-3 gap-2 sm:grid-cols-6"
                        >
                          {PARTY_PHASE_FLOW.map((step) => {
                            const isDone = step.stepNumber < currentStep.stepNumber;
                            const isActive = step.phase === currentStep.phase;
                            return (
                              <li
                                key={step.phase}
                                aria-current={isActive ? "step" : undefined}
                                className={`flex min-h-14 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition ${
                                  isActive
                                    ? "glow-gold bg-gold/15 text-gold"
                                    : isDone
                                      ? "border-mint/50 bg-mint/10 text-mint"
                                      : "border-white/10 bg-night-950/45 text-ink-muted opacity-65"
                                }`}
                              >
                                <span className="dq-num text-[11px] font-bold uppercase tracking-wider">
                                  {isDone ? (
                                    <CheckCircle2
                                      className="mx-auto h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    `0${step.stepNumber}`
                                  )}
                                </span>
                                <span className="mt-0.5 text-xs font-extrabold">
                                  {step.shortLabel}
                                </span>
                              </li>
                            );
                          })}
                        </ol>

                        <div className="clay-inset flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                            <Sparkles className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                            <span>{currentStep.hostCue}</span>
                          </p>
                          <span className="dq-num text-xs font-bold uppercase tracking-wider text-ink-muted">
                            {round?.submissionCount ?? 0} submitted · {round?.totalVoteCount ?? 0} votes
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3">
                      {currentStep?.nextActionLabel ? (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void runAction("advance")}
                          className="btn3d btn3d-gold btn-shine min-h-12 px-6"
                        >
                          {busyAction === "advance" ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <SkipForward className="h-4 w-4" aria-hidden="true" />
                          )}
                          {currentStep.nextActionLabel}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={busyAction !== null || isCustomTooShort}
                        onClick={() => void runAction("next_round")}
                        className="btn3d btn3d-ghost min-h-12"
                      >
                        {busyAction === "next_round" ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Play className="h-4 w-4" aria-hidden="true" />
                        )}
                        Next Round
                      </button>

                      {activeGame.gameSlug === "death_by_ai" ? (
                        <button
                          type="button"
                          onClick={() => setNextRoundPickerOpen((open) => !open)}
                          aria-expanded={nextRoundPickerOpen}
                          className="btn3d btn3d-sm btn3d-ghost min-h-12"
                        >
                          {nextRoundPickerOpen ? (
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          )}
                          Choose Next Scenario
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void runAction("end")}
                        className="btn3d btn3d-coral min-h-12 sm:ml-auto"
                      >
                        {busyAction === "end" ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Square className="h-4 w-4" aria-hidden="true" />
                        )}
                        End Game
                      </button>
                    </div>

                    {nextRoundPickerOpen && activeGame.gameSlug === "death_by_ai" ? (
                      <div className="clay-inset p-4">
                        <ScenarioPicker
                          selectedPromptId={selectedPromptId}
                          customPrompt={customPrompt}
                          usedPromptIds={usedPromptIds}
                          inputId="playground-next-round-crisis"
                          label="Next Round Scenario"
                          onSelectPrompt={handleSelectPrompt}
                          onChangeCustomPrompt={handleCustomPromptChange}
                        />
                      </div>
                    ) : null}
                  </section>

                  <section className="clay space-y-4 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-ink">
                        Submissions &amp; Reveal ({entries.length})
                      </h3>

                      {round?.phase === "reveal" && entries.length > 1 ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => cycleSpotlight(-1)}
                            className="btn3d btn3d-sm btn3d-ghost"
                          >
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                            Prev Spotlight
                          </button>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => cycleSpotlight(1)}
                            className="btn3d btn3d-sm btn3d-ghost"
                          >
                            Next Spotlight
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {entries.length === 0 ? (
                      <div className="clay-inset p-6 text-center">
                        <p className="text-sm font-semibold text-ink-soft">
                          No plans submitted yet. Players join on{" "}
                          <span className="font-mono text-gold">/play/party</span>.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {entries.map((entry) => {
                          const plan = parseDeathByAiPayload(entry.payload);
                          const verdict = parseDeathByAiVerdict(entry.verdict);
                          const isSpotlit = round?.results.spotlightEntryId === entry.id;
                          return (
                            <article
                              key={entry.id}
                              className={`clay-tile flex flex-col justify-between gap-3 p-4 ${
                                isSpotlit ? "glow-gold" : ""
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-display text-base font-bold text-ink">
                                    #{entry.playerCode} {entry.nickname}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {verdict ? (
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                                          verdict.survived
                                            ? "bg-mint/20 text-mint"
                                            : "bg-coral/20 text-coral"
                                        }`}
                                      >
                                        {verdict.survived ? "SURVIVED" : "OUT"}
                                      </span>
                                    ) : null}
                                    <span className="pill dq-num text-gold">
                                      {entry.voteCount} vote
                                      {entry.voteCount === 1 ? "" : "s"}
                                    </span>
                                  </div>
                                </div>

                                {plan ? (
                                  <p className="clay-inset px-3 py-2.5 text-sm font-semibold italic text-ink-soft">
                                    &ldquo;{plan.survivalPlan}&rdquo;
                                  </p>
                                ) : null}

                                {verdict ? (
                                  <p className="text-xs font-bold text-gold">
                                    {verdict.headline}
                                  </p>
                                ) : null}
                              </div>

                              {round?.phase === "reveal" ? (
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    void runAction("spotlight", { entryId: entry.id })
                                  }
                                  className={`btn3d btn3d-sm w-full ${
                                    isSpotlit ? "btn3d-gold" : "btn3d-ghost"
                                  }`}
                                >
                                  {isSpotlit ? (
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                  ) : (
                                    <Tv className="h-4 w-4" aria-hidden="true" />
                                  )}
                                  {isSpotlit ? "On Big Screen" : "Spotlight"}
                                </button>
                              ) : null}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}
            </main>

            <aside className="space-y-6">
              <section className="clay space-y-4 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-ink">
                    <Tv className="h-5 w-5 text-gold" aria-hidden="true" />
                    Big Screen Preview
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowPreview((prev) => !prev)}
                    aria-pressed={showPreview}
                    className="btn3d btn3d-sm btn3d-ghost px-3"
                  >
                    {showPreview ? (
                      <>
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Show
                      </>
                    )}
                  </button>
                </div>

                {showPreview ? (
                  activeGame ? (
                    <ScaledStagePreview
                      sessionId={session.id}
                      game={activeGame}
                      entries={entries}
                      waitingCount={data?.waitingCount ?? 0}
                      serverNow={data?.serverNow ?? nowMs}
                      TvView={activeGameDef?.TvView ?? null}
                    />
                  ) : (
                    <div className="clay-inset flex aspect-video flex-col items-center justify-center p-5 text-center">
                      <span className="pill text-sky">Standby</span>
                      <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.16em] text-ink-muted">
                        Join at /play/party
                      </p>
                      <p className="dq-num mt-1 text-4xl font-bold tracking-widest text-gold">
                        {session.joinCode}
                      </p>
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                        <MapPin className="h-3.5 w-3.5 text-coral" aria-hidden="true" />
                        Return room: {session.returnRoomLocation}
                      </p>
                    </div>
                  )
                ) : (
                  <p className="clay-inset px-4 py-3 text-xs font-semibold text-ink-muted">
                    Preview hidden to reduce clutter. Use Open Big Screen for full stage output.
                  </p>
                )}
              </section>

              <section className="clay space-y-4 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-ink">
                    <Users className="h-5 w-5 text-mint" aria-hidden="true" />
                    Party Arena
                  </h2>
                  <span className="dq-num pill text-mint">
                    {data?.waitingCount ?? 0} waiting
                  </span>
                </div>

                <p className="text-xs font-semibold text-ink-muted">
                  {activeGameDef?.recommendedPlayersLabel ??
                    "Recommended player count unavailable for this game module."}
                </p>

                {waitingPlayers.length === 0 ? (
                  <div className="clay-inset p-4 text-center text-xs font-semibold text-ink-muted">
                    No players in the Return room yet. You can still rehearse or launch now.
                  </div>
                ) : (
                  <ul
                    aria-label="Players in Return room"
                    className="clay-inset flex max-h-60 flex-wrap gap-2 overflow-y-auto p-3"
                  >
                    {waitingPlayers.map((player) => (
                      <li
                        key={player.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-night-800/90 px-3 py-1 text-xs font-bold text-ink"
                      >
                        <span className="dq-num text-gold">#{player.playerCode}</span>
                        <span className="truncate">{player.nickname}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <Notice tone="info">
                  Party games never reduce quest scores or consume AI hints.
                </Notice>
              </section>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
