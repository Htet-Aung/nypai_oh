"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { CheckCircle2, Clock, Sparkles, Users, Vote } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Confetti } from "@/components/quest/QuestUi";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import type { PartyEntryDTO, PartyTvProps } from "@/types/party-game";

function formatStageTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function DeathByAiTvView({
  game,
  entries,
  waitingCount,
  serverNow,
}: PartyTvProps) {
  const round = game.currentRound;
  const [tickNow, setTickNow] = useState(serverNow);

  useEffect(() => {
    setTickNow(serverNow);
    const offset = serverNow - Date.now();
    const timer = setInterval(() => {
      setTickNow(Date.now() + offset);
    }, 250);
    return () => clearInterval(timer);
  }, [serverNow]);

  const prompt = useMemo(
    () => parseDeathByAiPrompt(round?.prompt ?? {}),
    [round?.prompt]
  );

  const remainingMs =
    round?.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - tickNow) : null;

  const spotlightEntry: PartyEntryDTO | null = useMemo(() => {
    if (!round || entries.length === 0) return null;
    const targetId = round.results.spotlightEntryId ?? round.results.winnerEntryId;
    if (targetId) {
      const found = entries.find((e) => e.id === targetId);
      if (found) return found;
    }
    return entries[0] ?? null;
  }, [entries, round]);

  const winnerEntry: PartyEntryDTO | null = useMemo(() => {
    if (!round?.results.winnerEntryId) return null;
    return entries.find((e) => e.id === round.results.winnerEntryId) ?? null;
  }, [entries, round?.results.winnerEntryId]);

  const sortedByVotes = useMemo(
    () =>
      [...entries].sort((a, b) => {
        if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
        return a.createdAt - b.createdAt;
      }),
    [entries]
  );

  if (!round) {
    return (
      <div className="clay flex min-h-[28rem] flex-col items-center justify-center p-10 text-center">
        <div className="dq-float">
          <ClayIcon name="flame" size={96} />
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

  const phase = round.phase;
  const maxVotes = Math.max(1, ...entries.map((e) => e.voteCount));
  const urgent = remainingMs !== null && remainingMs <= 10_000;

  return (
    <div className="flex flex-col gap-6">
      {/* Stage Top Strip */}
      <div className="clay flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-4">
          <ClayIcon name="flame" size={56} className="shrink-0" />
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {game.title}
            </h2>
            <p className="text-sm font-extrabold text-gold">
              Round {round.roundNumber} · {prompt.category}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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

      {/* Main Stage Card */}
      <div className="clay relative overflow-hidden p-7 sm:p-9">
        {/* PROMPTING / SUBMITTING */}
        {phase === "prompting" || phase === "submitting" ? (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="dq-float hidden shrink-0 sm:block" style={{ "--fd": "3.8s", "--r": "4deg" } as CSSProperties}>
                <ClayIcon name="skull" size={84} />
              </div>
              <div className="space-y-3">
                <h3 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                  {prompt.title}
                </h3>
                <p className="max-w-4xl text-2xl font-semibold leading-relaxed text-ink-soft sm:text-3xl">
                  {prompt.scenario}
                </p>
              </div>
            </div>

            <div className="clay-inset glow-gold flex flex-wrap items-center justify-between gap-4 px-6 py-5">
              <div className="flex items-center gap-3">
                <Sparkles className="h-7 w-7 text-gold" aria-hidden="true" />
                <p className="font-display text-xl font-bold text-ink">
                  {phase === "prompting"
                    ? "Get ready! Open /play/party on your phone."
                    : "Type your survival plan on /play/party now!"}
                </p>
              </div>
              <span className="dq-num rounded-full bg-gold px-4 py-2 text-lg font-bold text-[#3a2300]">
                {entries.length} LOCKED IN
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

        {/* JUDGING */}
        {phase === "judging" ? (
          <div className="flex min-h-[20rem] flex-col items-center justify-center gap-4 text-center">
            <div className="dq-float" style={{ "--fd": "1.6s", "--r": "8deg" } as CSSProperties}>
              <ClayIcon name="robot" size={112} />
            </div>
            <h3 className="font-display text-4xl font-bold text-ink">
              The AI Is Judging {entries.length} Survival Plans
            </h3>
            <p className="max-w-2xl text-xl font-semibold text-ink-soft">
              Calculating campus survival odds for &ldquo;{prompt.title}&rdquo;...
            </p>
            <span className="mt-2 flex gap-2" aria-hidden="true">
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-coral [animation-delay:-0.3s]" />
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-gold [animation-delay:-0.15s]" />
              <span className="h-3.5 w-3.5 animate-bounce rounded-full bg-mint" />
            </span>
          </div>
        ) : null}

        {/* REVEAL */}
        {phase === "reveal" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <h3 className="font-display text-3xl font-bold text-ink">
                {prompt.title}
              </h3>
              <span className="pill px-4 py-1.5 text-sm uppercase tracking-wider text-gold">
                AI Verdict Reveal
              </span>
            </div>

            {spotlightEntry ? (
              (() => {
                const verdict = parseDeathByAiVerdict(spotlightEntry.verdict);
                const plan = parseDeathByAiPayload(spotlightEntry.payload);
                const survived = verdict?.survived ?? false;
                return (
                  <div
                    className={`clay-tile relative p-7 ${
                      survived ? "glow-mint" : ""
                    }`}
                    style={
                      survived
                        ? undefined
                        : { boxShadow: "0 0 0 2px #ff5d7d, 0 0 36px rgba(255,93,125,0.4)" }
                    }
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <ClayIcon name={survived ? "heart" : "skull"} size={64} className="shrink-0" />
                        <p className="font-display text-2xl font-bold text-ink sm:text-3xl">
                          #{spotlightEntry.playerCode} {spotlightEntry.nickname}
                        </p>
                      </div>
                      <span
                        className={`dq-stamp inline-flex items-center gap-2 rounded-2xl border-4 px-5 py-2 font-display text-xl font-bold uppercase tracking-wider ${
                          survived
                            ? "border-mint bg-mint/15 text-mint"
                            : "border-coral bg-coral/15 text-coral"
                        }`}
                        style={{ "--rot": survived ? "-4deg" : "4deg" } as CSSProperties}
                      >
                        {survived ? "SURVIVED" : "ELIMINATED"}
                      </span>
                    </div>

                    {plan ? (
                      <p className="clay-inset mt-4 px-5 py-3.5 text-xl font-semibold italic text-ink-soft">
                        &ldquo;{plan.survivalPlan}&rdquo;
                      </p>
                    ) : null}

                    {verdict ? (
                      <div className="mt-5 space-y-2">
                        <p className="font-display text-3xl font-bold text-gold">
                          {verdict.headline}
                        </p>
                        <p className="text-2xl font-semibold leading-relaxed text-ink">
                          {verdict.story}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              <p className="text-xl font-semibold text-ink-soft">
                No survival plans were submitted this round.
              </p>
            )}

            {entries.length > 1 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {entries.map((entry) => {
                  const verdict = parseDeathByAiVerdict(entry.verdict);
                  const isSpotlit = spotlightEntry?.id === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className={`clay-inset flex items-center justify-between px-4 py-3 ${
                        isSpotlit ? "glow-gold" : ""
                      }`}
                    >
                      <span className="truncate font-bold text-ink">
                        #{entry.playerCode} {entry.nickname}
                      </span>
                      <span
                        className={`ml-2 shrink-0 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                          verdict?.survived
                            ? "bg-mint/20 text-mint"
                            : "bg-coral/20 text-coral"
                        }`}
                      >
                        {verdict?.survived ? "SURVIVED" : "OUT"}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* VOTING */}
        {phase === "voting" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Vote className="h-8 w-8 text-gold" aria-hidden="true" />
                <h3 className="font-display text-3xl font-bold text-ink">
                  Vote on Your Phone: Funniest Survival!
                </h3>
              </div>
              <span className="dq-num pill px-4 py-2 text-lg font-bold text-gold">
                {round.totalVoteCount} VOTES CAST
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {sortedByVotes.map((entry) => {
                const verdict = parseDeathByAiVerdict(entry.verdict);
                const widthPct = Math.round((entry.voteCount / maxVotes) * 100);
                return (
                  <div
                    key={entry.id}
                    className="clay-tile p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-ink">
                        #{entry.playerCode} {entry.nickname}
                      </span>
                      <span className="dq-num text-xl font-bold text-gold">
                        {entry.voteCount}
                      </span>
                    </div>
                    {verdict ? (
                      <p className="mt-1 truncate text-sm font-semibold text-ink-soft">
                        {verdict.headline}
                      </p>
                    ) : null}
                    <div className="track track-gold mt-3 h-3">
                      <i style={{ width: entry.voteCount > 0 ? `calc(${Math.max(12, widthPct)}% - 4px)` : "0%" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* RESULTS */}
        {phase === "results" ? (
          <div className="space-y-6">
            {winnerEntry ? (
              (() => {
                const verdict = parseDeathByAiVerdict(winnerEntry.verdict);
                const plan = parseDeathByAiPayload(winnerEntry.payload);
                return (
                  <div className="clay-tile glow-gold relative overflow-hidden p-8 text-center">
                    <Confetti count={44} />
                    <div className="dq-drop mx-auto w-fit">
                      <ClayIcon name="crown" size={108} />
                    </div>
                    <h3 className="font-display mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                      #{winnerEntry.playerCode} {winnerEntry.nickname}
                    </h3>
                    <p className="dq-num mt-2 text-xl font-bold text-gold">
                      ROUND {round.roundNumber} CHAMPION · {winnerEntry.voteCount} VOTES
                      {game.config.bonusPointsEnabled
                        ? ` · +${game.config.bonusPointsPerWin} BONUS PTS`
                        : ""}
                    </p>
                    {plan ? (
                      <p className="clay-inset mx-auto mt-4 max-w-3xl px-5 py-3 text-xl font-semibold italic text-ink-soft">
                        &ldquo;{plan.survivalPlan}&rdquo;
                      </p>
                    ) : null}
                    {verdict ? (
                      <p className="mx-auto mt-4 max-w-3xl text-xl font-semibold text-ink">
                        {verdict.story}
                      </p>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              <div className="clay-inset p-8 text-center">
                <h3 className="font-display text-3xl font-bold text-ink">
                  Round Complete
                </h3>
                <p className="mt-2 text-lg font-semibold text-ink-soft">
                  Ready for the next round!
                </p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
