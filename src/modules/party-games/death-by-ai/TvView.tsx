"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Loader2,
  ShieldCheck,
  Skull,
  Sparkles,
  Users,
  Vote,
} from "lucide-react";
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
      <div className="flex min-h-[28rem] flex-col items-center justify-center rounded-3xl border border-[#d4a843]/40 bg-[#2e0814]/90 p-10 text-center">
        <Flame className="h-14 w-14 text-[#f2cf78]" aria-hidden="true" />
        <h2 className="font-passport-display mt-4 text-4xl font-black tracking-tight text-[#faf6f0]">
          {game.title}
        </h2>
        <p className="mt-3 text-xl text-[#e6d7c3]">
          Waiting for the host to launch Round 1.
        </p>
      </div>
    );
  }

  const phase = round.phase;
  const maxVotes = Math.max(1, ...entries.map((e) => e.voteCount));

  return (
    <div className="flex flex-col gap-6">
      {/* Stage Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#d4a843]/40 bg-[#2e0814]/95 px-6 py-4 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d4a843] text-[#2a0912] shadow-lg">
            <Flame className="h-8 w-8" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-passport-display text-2xl font-black tracking-tight text-[#faf6f0] sm:text-3xl">
              {game.title}
            </h2>
            <p className="font-passport-mono text-sm font-semibold text-[#f2cf78]">
              Round {round.roundNumber} · {prompt.category}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-2xl border border-[#d4a843]/35 bg-[#1e050d] px-4 py-2.5">
            <Users className="h-5 w-5 text-[#f2cf78]" aria-hidden="true" />
            <span className="font-passport-mono text-2xl font-black tabular-nums text-[#faf6f0]">
              {round.submissionCount}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-[#e6d7c3]">
              / {waitingCount} in room
            </span>
          </div>

          {remainingMs !== null ? (
            <div
              className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 ${
                remainingMs <= 10_000
                  ? "border-rose-400 bg-rose-950/70 text-rose-200"
                  : "border-[#d4a843]/60 bg-[#4a0c1b] text-[#f2cf78]"
              }`}
            >
              <Clock className="h-5 w-5" aria-hidden="true" />
              <span className="font-passport-mono text-3xl font-black tabular-nums">
                {formatStageTimer(remainingMs)}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Main Stage Card */}
      <div className="rounded-3xl border border-[#d4a843]/40 bg-[#2e0814]/95 p-7 shadow-2xl sm:p-9">
        {/* PROMPTING / SUBMITTING */}
        {phase === "prompting" || phase === "submitting" ? (
          <div className="space-y-6">
            <h3 className="font-passport-display text-4xl font-black tracking-tight text-[#faf6f0] sm:text-5xl">
              {prompt.title}
            </h3>
            <p className="max-w-4xl text-2xl leading-relaxed font-medium text-[#f3e6cf] sm:text-3xl">
              {prompt.scenario}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d4a843]/50 bg-[#4a0c1b]/80 px-6 py-5">
              <div className="flex items-center gap-3">
                <Sparkles className="h-7 w-7 text-[#f2cf78]" aria-hidden="true" />
                <p className="text-xl font-bold text-[#faf6f0]">
                  {phase === "prompting"
                    ? "Get ready! Open /play/party on your phone."
                    : "Type your survival plan on /play/party now!"}
                </p>
              </div>
              <span className="font-passport-mono rounded-xl bg-[#d4a843] px-4 py-2 text-lg font-black text-[#2a0912] tabular-nums">
                {entries.length} LOCKED IN
              </span>
            </div>

            {entries.length > 0 ? (
              <div className="flex flex-wrap gap-2.5 pt-2">
                {entries.map((entry) => (
                  <span
                    key={entry.id}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-950/60 px-4 py-1.5 text-base font-bold text-emerald-200"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    #{entry.playerCode} {entry.nickname}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* JUDGING */}
        {phase === "judging" ? (
          <div className="flex min-h-[20rem] flex-col items-center justify-center gap-5 text-center">
            <Loader2
              className="h-16 w-16 animate-spin text-[#f2cf78]"
              aria-hidden="true"
            />
            <h3 className="font-passport-display text-4xl font-black text-[#faf6f0]">
              Gemini AI Is Judging {entries.length} Survival Plans
            </h3>
            <p className="max-w-2xl text-xl text-[#e6d7c3]">
              Calculating campus survival odds for &ldquo;{prompt.title}&rdquo;...
            </p>
          </div>
        ) : null}

        {/* REVEAL */}
        {phase === "reveal" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4a843]/25 pb-4">
              <h3 className="font-passport-display text-3xl font-black text-[#faf6f0]">
                {prompt.title}
              </h3>
              <span className="font-passport-mono rounded-full border border-[#d4a843]/50 bg-[#4a0c1b] px-4 py-1.5 text-sm font-black uppercase tracking-wider text-[#f2cf78]">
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
                    className={`rounded-3xl border-2 p-7 shadow-xl ${
                      survived
                        ? "border-emerald-400 bg-emerald-950/50"
                        : "border-rose-400 bg-rose-950/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <p className="text-2xl font-black text-white sm:text-3xl">
                        #{spotlightEntry.playerCode} {spotlightEntry.nickname}
                      </p>
                      <span
                        className={`font-passport-mono inline-flex -rotate-2 items-center gap-2 rounded-lg border-2 px-5 py-2 text-lg font-black uppercase tracking-wider ${
                          survived
                            ? "border-emerald-300 bg-emerald-400 text-[#0c2918]"
                            : "border-rose-300 bg-rose-500 text-white"
                        }`}
                      >
                        {survived ? (
                          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                        ) : (
                          <Skull className="h-6 w-6" aria-hidden="true" />
                        )}
                        {survived ? "SURVIVED" : "ELIMINATED"}
                      </span>
                    </div>

                    {plan ? (
                      <p className="mt-4 rounded-2xl bg-[#1e050d]/80 px-5 py-3.5 text-xl italic text-[#f3e6cf]">
                        &ldquo;{plan.survivalPlan}&rdquo;
                      </p>
                    ) : null}

                    {verdict ? (
                      <div className="mt-5 space-y-2">
                        <p className="font-passport-display text-3xl font-black text-[#f2cf78]">
                          {verdict.headline}
                        </p>
                        <p className="text-2xl leading-relaxed text-[#faf6f0]">
                          {verdict.story}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              <p className="text-xl text-[#e6d7c3]">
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
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                        isSpotlit
                          ? "border-[#d4a843] bg-[#4a0c1b]"
                          : "border-[#d4a843]/25 bg-[#1e050d]/70"
                      }`}
                    >
                      <span className="truncate font-bold text-[#faf6f0]">
                        #{entry.playerCode} {entry.nickname}
                      </span>
                      <span
                        className={`font-passport-mono ml-2 shrink-0 rounded-full px-3 py-1 text-xs font-black uppercase ${
                          verdict?.survived
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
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
                <Vote className="h-8 w-8 text-[#f2cf78]" aria-hidden="true" />
                <h3 className="font-passport-display text-3xl font-black text-[#faf6f0]">
                  Vote on Your Phone: Funniest Survival!
                </h3>
              </div>
              <span className="font-passport-mono rounded-xl border border-[#d4a843]/50 bg-[#4a0c1b] px-4 py-2 text-lg font-black text-[#f2cf78] tabular-nums">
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
                    className="rounded-2xl border border-[#d4a843]/35 bg-[#1e050d]/85 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-black text-[#faf6f0]">
                        #{entry.playerCode} {entry.nickname}
                      </span>
                      <span className="font-passport-mono text-xl font-black tabular-nums text-[#f2cf78]">
                        {entry.voteCount}
                      </span>
                    </div>
                    {verdict ? (
                      <p className="mt-1 truncate text-sm font-semibold text-[#e6d7c3]">
                        {verdict.headline}
                      </p>
                    ) : null}
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#3a0b19]">
                      <div
                        className="h-full rounded-full bg-[#d4a843] transition-all duration-300"
                        style={{ width: `${entry.voteCount > 0 ? Math.max(12, widthPct) : 0}%` }}
                      />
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
                  <div className="rounded-3xl border-2 border-[#d4a843] bg-[#4a0c1b]/80 p-8 text-center shadow-2xl">
                    <Crown
                      className="mx-auto h-16 w-16 text-[#f2cf78]"
                      aria-hidden="true"
                    />
                    <h3 className="font-passport-display mt-3 text-4xl font-black tracking-tight text-[#faf6f0] sm:text-5xl">
                      #{winnerEntry.playerCode} {winnerEntry.nickname}
                    </h3>
                    <p className="font-passport-mono mt-2 text-xl font-black text-[#f2cf78] tabular-nums">
                      ROUND {round.roundNumber} CHAMPION · {winnerEntry.voteCount} VOTES
                      {game.config.bonusPointsEnabled
                        ? ` · +${game.config.bonusPointsPerWin} BONUS PTS`
                        : ""}
                    </p>
                    {plan ? (
                      <p className="mx-auto mt-4 max-w-3xl rounded-2xl bg-[#1e050d]/80 px-5 py-3 text-xl italic text-[#f3e6cf]">
                        &ldquo;{plan.survivalPlan}&rdquo;
                      </p>
                    ) : null}
                    {verdict ? (
                      <p className="mx-auto mt-4 max-w-3xl text-xl font-medium text-[#faf6f0]">
                        {verdict.story}
                      </p>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              <div className="rounded-3xl border border-[#d4a843]/35 bg-[#1e050d]/80 p-8 text-center">
                <h3 className="font-passport-display text-3xl font-black text-[#faf6f0]">
                  Round Complete
                </h3>
                <p className="mt-2 text-lg text-[#e6d7c3]">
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
