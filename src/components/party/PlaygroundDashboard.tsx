"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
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
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Sparkles,
  Square,
  Trophy,
  Tv,
  Users,
  Wand2,
} from "lucide-react";
import { adminFetch, formatCountdown } from "@/components/admin/admin-fetch";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { CenterState, Notice, Particles } from "@/components/quest/QuestUi";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import {
  parseHumanOrAiPayload,
  parseHumanOrAiPrompt,
} from "@/modules/party-games/human-or-ai/schema";
import {
  getPartyPhaseFlow,
  getPartyPhaseStepForGame,
  type AdminPartyPayloadDTO,
} from "@/modules/party-games/phase-flow";
import {
  getPartyGameDefinition,
  listPartyGameDefinitions,
} from "@/modules/party-games/registry";
import type {
  ActivePartyGameSummaryDTO,
  PartyEntryDTO,
  PartyPromptOption,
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
  const safeScreenActive = game.currentRound?.results.safeScreenActive === true;

  return (
    <div
      ref={frameRef}
      className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-white/15 bg-night-950/80"
      aria-label="Live Big Screen preview"
    >
      {safeScreenActive ? (
        <div className="flex h-full flex-col items-center justify-center p-4 text-center">
          <ShieldCheck className="h-8 w-8 text-mint" aria-hidden="true" />
          <p className="mt-2 font-display text-sm font-bold text-ink">Safe Screen Active</p>
          <p className="mt-1 text-xs font-semibold text-ink-muted">
            Visitors see a clean standby message on TV &amp; phones.
          </p>
        </div>
      ) : TvView ? (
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
  promptOptions,
  selectedPromptId,
  customPrompt,
  usedPromptIds = [],
  inputId,
  label,
  customPromptLabel,
  customPromptPlaceholder,
  supportsLivePromptGen,
  generatingPrompt,
  onSelectPrompt,
  onChangeCustomPrompt,
  onGenerateLivePrompt,
}: {
  promptOptions: PartyPromptOption[];
  selectedPromptId: string | null;
  customPrompt: string;
  usedPromptIds?: string[];
  inputId: string;
  label: string;
  customPromptLabel: string;
  customPromptPlaceholder: string;
  supportsLivePromptGen: boolean;
  generatingPrompt: boolean;
  onSelectPrompt: (promptId: string | null) => void;
  onChangeCustomPrompt: (value: string) => void;
  onGenerateLivePrompt: () => void;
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
        <div className="flex flex-wrap items-center gap-2">
          {supportsLivePromptGen ? (
            <button
              type="button"
              disabled={generatingPrompt}
              onClick={onGenerateLivePrompt}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-sky/50 bg-sky/15 px-3.5 text-xs font-extrabold text-sky transition hover:bg-sky/25 disabled:opacity-60"
            >
              {generatingPrompt ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Generate PG Prompt with AI
            </button>
          ) : null}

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
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {promptOptions.map((item) => {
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
                  {item.category}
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
          {customPromptLabel}
        </label>
        <input
          id={inputId}
          type="text"
          maxLength={280}
          value={customPrompt}
          onChange={(e) => onChangeCustomPrompt(e.target.value)}
          placeholder={customPromptPlaceholder}
          aria-invalid={isCustomTooShort || undefined}
          className="clay-field"
        />
        {isCustomTooShort ? (
          <p className="mt-1.5 text-xs font-bold text-amber">
            Enter at least 6 characters, or clear this field to use a curated prompt.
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
  const [generatingPrompt, setGeneratingPrompt] = useState(false);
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
    action:
      | "start"
      | "advance"
      | "spotlight"
      | "next_round"
      | "end"
      | "moderate"
      | "publish_lineup"
      | "toggle_safe_screen",
    extra?: {
      entryId?: string | null;
      hidden?: boolean;
      published?: boolean;
      safeScreenActive?: boolean;
    }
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
        hidden: extra?.hidden,
        published: extra?.published,
        safeScreenActive: extra?.safeScreenActive,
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

  async function handleGeneratePrompt() {
    const sessionId = data?.session?.id;
    if (!sessionId || generatingPrompt) return;
    setGeneratingPrompt(true);
    setErrorMsg(null);
    const res = await adminFetch<
      AdminPartyPayloadDTO & { generatedPrompt?: { customPrompt?: string } }
    >("/api/admin/party", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        action: "generate_prompt",
        gameSlug: data.activeGame?.gameSlug ?? selectedGameSlug,
        theme: customPrompt.trim() || undefined,
      }),
    });
    setGeneratingPrompt(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    const genText = res.data.generatedPrompt?.customPrompt;
    if (genText) {
      setSelectedPromptId(null);
      setCustomPrompt(genText);
    }
  }

  function handleSelectGame(slug: string) {
    setSelectedGameSlug(slug);
    setSelectedPromptId(null);
    setCustomPrompt("");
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
    ? getPartyGameDefinition(activeGame.gameSlug) ?? selectedGame
    : selectedGame;
  const isCustomTooShort =
    customPrompt.trim().length > 0 && customPrompt.trim().length < 6;

  const isHumanOrAi = activeGame?.gameSlug === "human_or_ai";
  const roundTitle = round
    ? isHumanOrAi
      ? parseHumanOrAiPrompt(round.prompt).title
      : parseDeathByAiPrompt(round.prompt).title
    : activeGame?.title ?? "";
  const roundSubtitle = round
    ? isHumanOrAi
      ? parseHumanOrAiPrompt(round.prompt).prompt
      : parseDeathByAiPrompt(round.prompt).scenario
    : "";

  const phaseFlow = activeGame ? getPartyPhaseFlow(activeGame.gameSlug) : [];
  const currentStep =
    activeGame && round
      ? getPartyPhaseStepForGame(activeGame.gameSlug, round.phase)
      : null;
  const phaseRemainingMs =
    round?.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - nowMs) : null;
  const isUrgent = phaseRemainingMs !== null && phaseRemainingMs <= 10_000;
  const safeScreenActive = round?.results.safeScreenActive === true;
  const lineup = round?.results.lineup ?? [];
  const lineupPublished = round?.results.lineupPublishedToTv === true;
  const leaderboard = round?.results.leaderboard ?? [];
  const flaggedCount = entries.filter(
    (e) => e.moderation?.flaggedUnsafe || e.moderation?.hiddenByHost
  ).length;

  function cycleSpotlight(direction: -1 | 1) {
    if (!round || entries.length <= 1) return;
    const visible = entries.filter((e) => !e.moderation?.hiddenByHost);
    if (visible.length <= 1) return;
    const currentIndex = visible.findIndex(
      (e) => e.id === round.results.spotlightEntryId
    );
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const nextIndex = (baseIndex + direction + visible.length) % visible.length;
    const target = visible[nextIndex];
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
                  Parent-safe Party Arena control for NYP SIT Open House staff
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
                        Pick a game and prompt for visitors &amp; parents waiting in the Return room.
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
                          onClick={() => handleSelectGame(gameDef.slug)}
                          aria-pressed={isSelected}
                          className={`clay-tile flex min-h-24 flex-col items-start gap-2 p-4 text-left transition ${
                            isSelected ? "glow-gold" : "hover:brightness-105"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
                              <Gamepad2 className="h-5 w-5 text-gold" aria-hidden="true" />
                              {gameDef.shortTitle}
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
                          Off by default. Round top scorer earns +{bonusPointsPerWin} bonus pts when enabled.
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

                  <ScenarioPicker
                    promptOptions={selectedGame.promptOptions}
                    selectedPromptId={selectedPromptId}
                    customPrompt={customPrompt}
                    inputId="playground-custom-prompt"
                    label={`Curated ${selectedGame.shortTitle} Prompts`}
                    customPromptLabel={selectedGame.customPromptLabel}
                    customPromptPlaceholder={selectedGame.customPromptPlaceholder}
                    supportsLivePromptGen={selectedGame.supportsLivePromptGen}
                    generatingPrompt={generatingPrompt}
                    onSelectPrompt={handleSelectPrompt}
                    onChangeCustomPrompt={handleCustomPromptChange}
                    onGenerateLivePrompt={() => void handleGeneratePrompt()}
                  />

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
                            LIVE · {activeGameDef.shortTitle} · Round {activeGame.currentRoundNumber}
                          </span>
                          <span className="pill text-gold">
                            {activeGame.config.bonusPointsEnabled
                              ? `+${activeGame.config.bonusPointsPerWin} bonus pts`
                              : "Just for fun"}
                          </span>
                          {flaggedCount > 0 ? (
                            <span className="pill text-coral">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              {flaggedCount} filtered
                            </span>
                          ) : null}
                        </div>
                        <h2 className="font-display mt-2 text-2xl font-bold text-ink">
                          {roundTitle}
                        </h2>
                        {roundSubtitle ? (
                          <p className="mt-1 max-w-3xl text-sm font-semibold leading-relaxed text-ink-soft">
                            {roundSubtitle}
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
                          {phaseFlow.map((step) => {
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
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runAction("toggle_safe_screen", {
                            safeScreenActive: !safeScreenActive,
                          })
                        }
                        aria-pressed={safeScreenActive}
                        className={`btn3d min-h-12 ${
                          safeScreenActive ? "btn3d-mint" : "btn3d-ghost"
                        }`}
                      >
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        {safeScreenActive ? "Resume Big Screen" : "Safe Screen"}
                      </button>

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
                        Choose Prompt
                      </button>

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

                    {nextRoundPickerOpen ? (
                      <div className="clay-inset p-4">
                        <ScenarioPicker
                          promptOptions={activeGameDef.promptOptions}
                          selectedPromptId={selectedPromptId}
                          customPrompt={customPrompt}
                          usedPromptIds={usedPromptIds}
                          inputId="playground-next-round-prompt"
                          label="Next Round Prompt"
                          customPromptLabel={activeGameDef.customPromptLabel}
                          customPromptPlaceholder={activeGameDef.customPromptPlaceholder}
                          supportsLivePromptGen={activeGameDef.supportsLivePromptGen}
                          generatingPrompt={generatingPrompt}
                          onSelectPrompt={handleSelectPrompt}
                          onChangeCustomPrompt={handleCustomPromptChange}
                          onGenerateLivePrompt={() => void handleGeneratePrompt()}
                        />
                      </div>
                    ) : null}
                  </section>

                  {/* Host-only Safety Check Lineup for Human or AI */}
                  {isHumanOrAi && lineup.length > 0 && (round?.phase === "reveal" || round?.phase === "voting" || round?.phase === "results") ? (
                    <section className="clay space-y-4 p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-display flex items-center gap-2 text-xl font-bold text-ink">
                            <ShieldCheck className="h-5 w-5 text-mint" aria-hidden="true" />
                            Host Safety Check Lineup (Private)
                          </h3>
                          <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                            Only staff can see which card is the AI Impostor and who wrote each human card before unmasking.
                          </p>
                        </div>

                        {round?.phase === "reveal" ? (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void runAction("publish_lineup", { published: !lineupPublished })
                            }
                            aria-pressed={lineupPublished}
                            className={`btn3d btn3d-sm ${
                              lineupPublished ? "btn3d-mint" : "btn3d-gold"
                            }`}
                          >
                            {lineupPublished ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                            {lineupPublished ? "Hide Cards from TV" : "Show Cards on TV"}
                          </button>
                        ) : null}
                      </div>

                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {lineup.map((card) => (
                          <article
                            key={card.cardId}
                            className={`clay-tile flex flex-col justify-between gap-3 p-4 ${
                              card.isAi ? "border border-coral/70 bg-coral/10" : ""
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky/20 font-display text-base font-bold text-sky">
                                  {card.slotLabel}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                                    card.isAi
                                      ? "bg-coral text-white"
                                      : "bg-mint/20 text-mint"
                                  }`}
                                >
                                  {card.isAi ? (
                                    <>
                                      <Bot className="mr-1 inline h-3 w-3" aria-hidden="true" />
                                      AI IMPOSTOR
                                    </>
                                  ) : (
                                    card.nickname ?? "HUMAN"
                                  )}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-ink">
                                &ldquo;{card.text}&rdquo;
                              </p>
                              <p className="dq-num text-xs font-bold text-gold">
                                {card.voteCount} vote{card.voteCount === 1 ? "" : "s"}
                              </p>
                            </div>

                            {card.entryId && round?.phase !== "results" ? (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void runAction("moderate", {
                                    entryId: card.entryId!,
                                    hidden: true,
                                  })
                                }
                                className="btn3d btn3d-sm btn3d-coral w-full"
                              >
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                Hide &amp; Swap
                              </button>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {/* Multi-Round Standings */}
                  {leaderboard.length > 0 && round?.phase === "results" ? (
                    <section className="clay space-y-3 p-5 sm:p-6">
                      <h3 className="font-display flex items-center gap-2 text-xl font-bold text-ink">
                        <Trophy className="h-5 w-5 text-gold" aria-hidden="true" />
                        Game Standings (Top {leaderboard.length})
                      </h3>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {leaderboard.map((row, idx) => (
                          <div
                            key={row.playerId}
                            className="clay-inset flex items-center justify-between px-4 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-bold text-ink">
                                <span className="dq-num mr-1.5 text-gold">#{idx + 1}</span>
                                #{row.playerCode} {row.nickname}
                              </p>
                              <p className="text-[11px] font-bold text-ink-muted">
                                {isHumanOrAi
                                  ? `${row.caughtAiCount ?? 0} AI caught · ${row.fooledVotesCount ?? 0} fooled`
                                  : `${row.survivedCount ?? 0} survived · streak ${row.currentStreak ?? 0}`}
                              </p>
                            </div>
                            <span className="dq-num ml-2 shrink-0 text-base font-bold text-gold">
                              {row.points}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {/* Submissions & Moderation Queue */}
                  <section className="clay space-y-4 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-ink">
                        Submissions &amp; Safety Moderation ({entries.length})
                      </h3>

                      {!isHumanOrAi && round?.phase === "reveal" && entries.length > 1 ? (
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
                          No entries submitted yet. Players join on{" "}
                          <span className="font-mono text-gold">/play/party</span>.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {entries.map((entry) => {
                          const plan = !isHumanOrAi ? parseDeathByAiPayload(entry.payload) : null;
                          const haiPayload = isHumanOrAi ? parseHumanOrAiPayload(entry.payload) : null;
                          const text = plan?.survivalPlan ?? haiPayload?.responseText ?? "";
                          const verdict = !isHumanOrAi ? parseDeathByAiVerdict(entry.verdict) : null;
                          const isSpotlit = !isHumanOrAi && round?.results.spotlightEntryId === entry.id;
                          const isHidden = entry.moderation?.hiddenByHost === true;
                          const isFlagged = entry.moderation?.flaggedUnsafe === true;
                          return (
                            <article
                              key={entry.id}
                              className={`clay-tile flex flex-col justify-between gap-3 p-4 ${
                                isSpotlit
                                  ? "glow-gold"
                                  : isHidden || isFlagged
                                    ? "border border-coral/60 opacity-85"
                                    : ""
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-display text-base font-bold text-ink">
                                    #{entry.playerCode} {entry.nickname}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isFlagged ? (
                                      <span className="rounded-full bg-coral/25 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-coral">
                                        Auto-Flagged
                                      </span>
                                    ) : isHidden ? (
                                      <span className="rounded-full bg-amber/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-amber">
                                        Hidden
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-mint/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-mint">
                                        Safe
                                      </span>
                                    )}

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

                                    {!isHumanOrAi ? (
                                      <span className="pill dq-num text-gold">
                                        {entry.voteCount} vote{entry.voteCount === 1 ? "" : "s"}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                {text ? (
                                  <p className="clay-inset px-3 py-2.5 text-sm font-semibold italic text-ink-soft">
                                    &ldquo;{text}&rdquo;
                                  </p>
                                ) : null}

                                {isFlagged && entry.moderation?.safetyReason ? (
                                  <p className="text-xs font-bold text-coral">
                                    Safety note: {entry.moderation.safetyReason}
                                  </p>
                                ) : null}

                                {verdict ? (
                                  <p className="text-xs font-bold text-gold">
                                    {verdict.headline}
                                  </p>
                                ) : null}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {!isHumanOrAi && round?.phase === "reveal" && !isHidden ? (
                                  <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() =>
                                      void runAction("spotlight", { entryId: entry.id })
                                    }
                                    className={`btn3d btn3d-sm flex-1 ${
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

                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    void runAction("moderate", {
                                      entryId: entry.id,
                                      hidden: !isHidden,
                                    })
                                  }
                                  className={`btn3d btn3d-sm flex-1 ${
                                    isHidden ? "btn3d-mint" : "btn3d-coral"
                                  }`}
                                >
                                  {isHidden ? (
                                    <>
                                      <Eye className="h-4 w-4" aria-hidden="true" />
                                      Restore
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                                      Hide from TV
                                    </>
                                  )}
                                </button>
                              </div>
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
                      entries={entries.filter((e) => !e.moderation?.hiddenByHost)}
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
                  3-layer PG safeguards active: instant word filter, AI screening, and host hide/safe-screen controls. Zero quest score or AI hint penalty.
                </Notice>
              </section>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
