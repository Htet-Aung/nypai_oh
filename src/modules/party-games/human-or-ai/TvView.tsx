"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Vote,
} from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Confetti } from "@/components/quest/QuestUi";
import { playPartySfx } from "@/lib/party/sfx";
import { parseHumanOrAiPrompt } from "@/modules/party-games/human-or-ai/schema";
import type { PartyTvProps } from "@/types/party-game";

function formatStageTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function HumanOrAiTvView({
  game,
  entries,
  waitingCount,
  serverNow,
}: PartyTvProps) {
  const round = game.currentRound;
  const [tickNow, setTickNow] = useState(serverNow);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const lastUnmaskRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setTickNow(serverNow);
    const offset = serverNow - Date.now();
    const timer = setInterval(() => {
      setTickNow(Date.now() + offset);
    }, 250);
    return () => clearInterval(timer);
  }, [serverNow]);

  const prompt = useMemo(
    () => parseHumanOrAiPrompt(round?.prompt ?? {}),
    [round?.prompt]
  );

  const phase = round?.phase ?? null;
  const lineup = useMemo(() => round?.results.lineup ?? [], [round?.results.lineup]);
  const lineupPublished = round?.results.lineupPublishedToTv === true;
  const fooledPercent = round?.results.fooledPercent ?? 0;
  const topBlufferCardId = round?.results.topBlufferCardId ?? null;
  const leaderboard = (round?.results.leaderboard ?? []).slice(0, 5);

  useEffect(() => {
    if (!sfxEnabled) return;
    if (phase === "results" && round?.id && lastUnmaskRoundRef.current !== round.id) {
      lastUnmaskRoundRef.current = round.id;
      playPartySfx("unmask");
    }
  }, [sfxEnabled, phase, round?.id]);

  if (!round) {
    return (
      <div className="clay flex min-h-[28rem] flex-col items-center justify-center p-10 text-center">
        <div className="dq-float">
          <ClayIcon name="robot" size={96} />
        </div>
        <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-ink">
          {game.title}
        </h2>
        <p className="mt-3 text-xl font-semibold text-ink-soft">
          Waiting for the host to launch Round 1.
        </p>
      </div>
    );
  }

  const remainingMs =
    round.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - tickNow) : null;
  const urgent = remainingMs !== null && remainingMs <= 10_000;
  const maxVotes = Math.max(1, ...lineup.map((c) => c.voteCount));
  const aiCard = lineup.find((c) => c.isAi || c.cardId === round.results.aiCardId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="clay flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-4">
          <ClayIcon name="robot" size={56} className="shrink-0" />
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {game.title}
            </h2>
            <p className="text-sm font-extrabold text-sky">
              Round {round.roundNumber} · {prompt.category}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSfxEnabled((v) => !v)}
            aria-label={sfxEnabled ? "Mute sound effects" : "Enable sound effects"}
            aria-pressed={sfxEnabled}
            className={`btn3d btn3d-sm px-3 ${sfxEnabled ? "btn3d-gold" : "btn3d-ghost"}`}
          >
            {sfxEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{sfxEnabled ? "SFX On" : "SFX Off"}</span>
          </button>

          <div className="clay-inset flex items-center gap-2 px-4 py-2.5">
            <Users className="h-5 w-5 text-mint" aria-hidden="true" />
            <span className="dq-num text-2xl font-bold text-ink">
              {round.submissionCount}
            </span>
            <span className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">
              / {waitingCount} in room
            </span>
          </div>

          {remainingMs !== null ? (
            <div
              className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 ${
                urgent
                  ? "dq-urgent bg-coral text-white shadow-[0_0_24px_rgba(255,93,125,0.55)]"
                  : "clay-inset text-gold"
              }`}
            >
              <Clock className="h-5 w-5" aria-hidden="true" />
              <span className="dq-num text-3xl font-bold">
                {formatStageTimer(remainingMs)}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="clay relative overflow-hidden p-7 sm:p-9">
        {phase === "prompting" || phase === "submitting" ? (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="dq-float hidden shrink-0 sm:block" style={{ "--fd": "3.6s", "--r": "-4deg" } as CSSProperties}>
                <ClayIcon name="owl" size={84} />
              </div>
              <div className="space-y-3">
                <h3 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                  {prompt.title}
                </h3>
                <p className="max-w-4xl text-2xl font-semibold leading-relaxed text-ink-soft sm:text-3xl">
                  {prompt.prompt}
                </p>
              </div>
            </div>

            <div className="clay-inset glow-gold flex flex-wrap items-center justify-between gap-4 px-6 py-5">
              <div className="flex items-center gap-3">
                <Sparkles className="h-7 w-7 text-gold" aria-hidden="true" />
                <p className="font-display text-xl font-bold text-ink">
                  {phase === "prompting"
                    ? "Get ready! Open /play/party on your phone."
                    : "Type a witty PG answer on /play/party — 1 AI impostor will hide among you!"}
                </p>
              </div>
              <span className="dq-num rounded-full bg-gold px-4 py-2 text-lg font-bold text-[#3a2300]">
                {round.submissionCount} LOCKED IN
              </span>
            </div>

            {entries.length > 0 ? (
              <div className="flex flex-wrap gap-2.5 pt-2">
                {entries.map((entry) => (
                  <span
                    key={entry.id}
                    className="inline-flex items-center gap-2 rounded-full border border-mint/60 bg-mint/15 px-4 py-1.5 text-base font-bold text-mint"
                  >
                    <CheckCircle2 className="h-4 w-4 text-mint" aria-hidden="true" />
                    #{entry.playerCode} {entry.nickname}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {phase === "judging" ? (
          <div className="flex min-h-[20rem] flex-col items-center justify-center gap-4 text-center">
            <div className="dq-float" style={{ "--fd": "1.6s", "--r": "8deg" } as CSSProperties}>
              <ClayIcon name="robot" size={112} />
            </div>
            <h3 className="font-display text-4xl font-bold text-ink">
              Planting the AI Impostor…
            </h3>
            <p className="max-w-2xl text-xl font-semibold text-ink-soft">
              Screening answers for parent-friendly fun &amp; writing a sneaky bot bluff.
            </p>
            <span className="mt-2 flex gap-2" aria-hidden="true">
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-sky [animation-delay:-0.3s]" />
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-gold [animation-delay:-0.15s]" />
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-mint" />
            </span>
          </div>
        ) : null}

        {phase === "reveal" && !lineupPublished ? (
          <div className="flex min-h-[20rem] flex-col items-center justify-center gap-4 text-center">
            <div className="dq-float" style={{ "--fd": "3s", "--r": "-5deg" } as CSSProperties}>
              <ClayIcon name="shield" size={108} />
            </div>
            <span className="pill text-mint">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Safety Check In Progress
            </span>
            <h3 className="font-display text-4xl font-bold text-ink">
              Host Is Checking the Lineup!
            </h3>
            <p className="max-w-2xl text-xl font-semibold text-ink-soft">
              In a moment, anonymous cards appear and <strong className="text-gold">1 AI Impostor</strong> hides right among the humans.
            </p>
          </div>
        ) : null}

        {(phase === "reveal" && lineupPublished) || phase === "voting" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold uppercase tracking-wider text-sky">
                  {prompt.title}
                </p>
                <h3 className="font-display mt-1 text-3xl font-bold text-ink sm:text-4xl">
                  {phase === "voting"
                    ? "Spot the AI Impostor on Your Phone!"
                    : "Read Every Card — Who Sounds Like a Bot?"}
                </h3>
              </div>
              {phase === "voting" ? (
                <span className="dq-num pill px-4 py-2 text-lg font-bold text-gold">
                  <Vote className="mr-1.5 inline h-5 w-5" aria-hidden="true" />
                  {round.totalVoteCount} VOTES CAST
                </span>
              ) : (
                <span className="pill px-4 py-2 text-sm uppercase tracking-wider text-sky">
                  1 AI Impostor Hidden
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lineup.map((card) => {
                const widthPct = Math.round((card.voteCount / maxVotes) * 100);
                return (
                  <div key={card.cardId} className="clay-tile flex flex-col justify-between gap-4 p-5">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky/20 font-display text-xl font-bold text-sky">
                          {card.slotLabel}
                        </span>
                        {phase === "voting" ? (
                          <span className="dq-num text-xl font-bold text-gold">
                            {card.voteCount}
                          </span>
                        ) : null}
                      </div>
                      <p className="font-display text-xl font-semibold leading-snug text-ink">
                        &ldquo;{card.text}&rdquo;
                      </p>
                    </div>
                    {phase === "voting" ? (
                      <div className="track track-gold h-3">
                        <i
                          style={{
                            width:
                              card.voteCount > 0
                                ? `calc(${Math.max(12, widthPct)}% - 4px)`
                                : "0%",
                          }}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {phase === "results" ? (
          <div className="space-y-6">
            <div className="clay-tile glow-gold relative overflow-hidden p-6 text-center">
              <Confetti count={38} />
              <div className="relative z-10 flex flex-col items-center gap-2">
                <span className="pill text-coral">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  AI Unmasked
                </span>
                <h3 className="font-display text-3xl font-bold text-ink sm:text-5xl">
                  Card {aiCard?.slotLabel ?? "?"} Was the AI Impostor!
                </h3>
                <p className="dq-num text-xl font-bold text-gold">
                  {fooledPercent}% OF THE ROOM FOOLED
                  {round.results.detectivePlayerIds && round.results.detectivePlayerIds.length > 0
                    ? ` · ${round.results.detectivePlayerIds.length} DETECTIVE${round.results.detectivePlayerIds.length === 1 ? "" : "S"} CAUGHT IT!`
                    : ""}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lineup.map((card) => {
                const isAi = card.isAi === true || card.cardId === round.results.aiCardId;
                const isTopBluffer = !isAi && card.cardId === topBlufferCardId;
                return (
                  <div
                    key={card.cardId}
                    className={`clay-tile flex flex-col justify-between gap-3 p-5 ${
                      isAi ? "border-2 border-coral bg-coral/15" : isTopBluffer ? "glow-gold" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl font-display text-lg font-bold ${
                          isAi ? "bg-coral text-white" : "bg-mint/20 text-mint"
                        }`}
                      >
                        {card.slotLabel}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                          isAi
                            ? "bg-coral text-white"
                            : isTopBluffer
                              ? "bg-gold text-[#3a2300]"
                              : "bg-mint/20 text-mint"
                        }`}
                      >
                        {isAi ? "🤖 AI IMPOSTOR" : isTopBluffer ? "TOP BLUFFER" : "HUMAN"}
                      </span>
                    </div>

                    <p className="font-display text-lg font-semibold leading-snug text-ink">
                      &ldquo;{card.text}&rdquo;
                    </p>

                    <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs font-bold">
                      <span className={isAi ? "text-coral" : "text-ink-soft"}>
                        {isAi
                          ? "Written by Gemini AI"
                          : `${card.nickname ?? "Explorer"}${card.playerCode ? ` #${card.playerCode}` : ""}`}
                      </span>
                      <span className="dq-num text-gold">
                        {card.voteCount} vote{card.voteCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {leaderboard.length > 0 ? (
              <div className="clay-inset p-5">
                <div className="mb-3 flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-gold" aria-hidden="true" />
                  <h4 className="font-display text-xl font-bold text-ink">
                    Turing Bluff Standings
                  </h4>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={row.playerId}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 ${
                        idx === 0
                          ? "border-gold/70 bg-gold/15"
                          : "border-white/10 bg-night-900/60"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-bold text-ink">
                          <span className="dq-num mr-1.5 text-gold">#{idx + 1}</span>
                          {row.nickname}
                        </p>
                        <p className="text-xs font-bold text-ink-muted">
                          {row.caughtAiCount ?? 0} AI caught · {row.fooledVotesCount ?? 0} fooled
                        </p>
                      </div>
                      <span className="dq-num ml-2 shrink-0 text-lg font-bold text-gold">
                        {row.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
