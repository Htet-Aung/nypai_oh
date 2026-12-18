"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Loader2,
  Send,
  ShieldCheck,
  Skull,
  ThumbsUp,
} from "lucide-react";
import {
  parseDeathByAiPayload,
  parseDeathByAiPrompt,
  parseDeathByAiVerdict,
} from "@/modules/party-games/death-by-ai/schema";
import type { PartyPhoneProps } from "@/types/party-game";

function formatShortCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function DeathByAiPhoneView({
  game,
  myEntry,
  entries,
  serverNow,
  onSubmitPlan,
  onVote,
}: PartyPhoneProps) {
  const round = game.currentRound;
  const prompt = useMemo(
    () => parseDeathByAiPrompt(round?.prompt ?? {}),
    [round?.prompt]
  );

  const existingPlan = useMemo(
    () => (myEntry ? parseDeathByAiPayload(myEntry.payload)?.survivalPlan ?? "" : ""),
    [myEntry]
  );

  const [draftPlan, setDraftPlan] = useState(existingPlan);
  const [submitting, setSubmitting] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tickNow, setTickNow] = useState(serverNow);

  useEffect(() => {
    setDraftPlan(existingPlan);
    setFeedbackMsg(null);
    setErrorMsg(null);
  }, [round?.id, existingPlan]);

  useEffect(() => {
    setTickNow(serverNow);
    const offset = serverNow - Date.now();
    const timer = setInterval(() => {
      setTickNow(Date.now() + offset);
    }, 250);
    return () => clearInterval(timer);
  }, [serverNow]);

  if (!round) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Flame className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">{game.title}</h2>
        <p className="mt-1 text-sm text-slate-600">
          Stand by while the host starts the next round.
        </p>
      </div>
    );
  }

  const remainingMs =
    round.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - tickNow) : null;
  const myVerdict = parseDeathByAiVerdict(myEntry?.verdict);
  const winnerEntry = round.results.winnerEntryId
    ? entries.find((e) => e.id === round.results.winnerEntryId) ?? null
    : null;

  async function handlePlanSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = draftPlan.trim();
    if (trimmed.length < 2) {
      setErrorMsg("Enter at least 2 characters for your survival plan.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    const res = await onSubmitPlan({ survivalPlan: trimmed });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? "Could not save your plan. Try again.");
      return;
    }
    setFeedbackMsg("Survival plan locked in! Watch the room TV.");
  }

  async function handleVoteClick(entryId: string) {
    if (votingId) return;
    setVotingId(entryId);
    setErrorMsg(null);
    const res = await onVote(entryId);
    setVotingId(null);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? "Could not submit vote.");
    }
  }

  return (
    <div className="space-y-4">
      {/* Scenario Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            Round {round.roundNumber} · {prompt.category}
          </span>
          {remainingMs !== null ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-black tabular-nums ${
                remainingMs <= 10_000
                  ? "bg-rose-100 text-rose-800"
                  : "bg-slate-900 text-white"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatShortCountdown(remainingMs)}
            </span>
          ) : null}
        </div>

        <h2 className="mt-3 text-xl font-black tracking-tight text-slate-900">
          {prompt.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {prompt.scenario}
        </p>
      </section>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {errorMsg}
        </div>
      ) : null}

      {feedbackMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          {feedbackMsg}
        </div>
      ) : null}

      {/* PROMPTING */}
      {round.phase === "prompting" ? (
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center">
          <p className="text-base font-bold text-blue-950">
            Read the crisis on the room TV!
          </p>
          <p className="mt-1 text-sm text-blue-800">
            Submission opens in a moment. Think of your wildest SIT survival move.
          </p>
        </section>
      ) : null}

      {/* SUBMITTING */}
      {round.phase === "submitting" ? (
        <form
          onSubmit={handlePlanSubmit}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <label
              htmlFor="survival-plan-input"
              className="text-sm font-bold text-slate-900"
            >
              Your Survival Plan
            </label>
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
              {draftPlan.length}/{prompt.maxChars}
            </span>
          </div>

          <textarea
            id="survival-plan-input"
            rows={3}
            maxLength={prompt.maxChars}
            value={draftPlan}
            onChange={(e) => setDraftPlan(e.target.value)}
            placeholder="e.g., Bribe the delivery bot with a fresh USB-C cable and sprint to Block L..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />

          <button
            type="submit"
            disabled={submitting || draftPlan.trim().length < 2}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-base font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-5 w-5" aria-hidden="true" />
            )}
            {myEntry ? "Update Survival Plan" : "Lock In Survival Plan"}
          </button>
        </form>
      ) : null}

      {/* JUDGING */}
      {round.phase === "judging" ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <Loader2
            className="mx-auto h-8 w-8 animate-spin text-amber-600"
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-bold text-amber-950">
            Gemini AI is judging all plans...
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Eyes up on the room TV for the dramatic reveal!
          </p>
        </section>
      ) : null}

      {/* REVEAL */}
      {round.phase === "reveal" ? (
        <section className="space-y-3">
          {myVerdict ? (
            <div
              className={`rounded-2xl border-2 p-5 ${
                myVerdict.survived
                  ? "border-emerald-500 bg-emerald-50"
                  : "border-rose-400 bg-rose-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Your AI Verdict
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black uppercase ${
                    myVerdict.survived
                      ? "bg-emerald-600 text-white"
                      : "bg-rose-600 text-white"
                  }`}
                >
                  {myVerdict.survived ? (
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {myVerdict.survived ? "SURVIVED" : "ELIMINATED"}
                </span>
              </div>
              <h3 className="mt-2 text-lg font-black text-slate-900">
                {myVerdict.headline}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {myVerdict.story}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
              Watch the room TV as AI verdicts are revealed!
            </div>
          )}
        </section>
      ) : null}

      {/* VOTING */}
      {round.phase === "voting" ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h3 className="text-base font-black text-slate-900">
              Vote for the Funniest Survival
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {myEntry
                ? "Tap one explorer below to cast or change your vote."
                : "Submit a plan in the next round to unlock voting."}
            </p>
          </div>

          <div className="space-y-2.5">
            {entries.map((entry) => {
              const verdict = parseDeathByAiVerdict(entry.verdict);
              const isMine = myEntry?.id === entry.id;
              const disabledSelf = isMine && entries.length > 1;
              const isSelected = myEntry?.votedForEntryId === entry.id;

              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!myEntry || disabledSelf || votingId !== null}
                  onClick={() => void handleVoteClick(entry.id)}
                  className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? "border-blue-600 bg-blue-50 ring-2 ring-blue-600/20"
                      : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                  } disabled:cursor-not-allowed disabled:opacity-55`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      #{entry.playerCode} {entry.nickname}
                      {isMine ? " (You)" : ""}
                    </p>
                    {verdict ? (
                      <p className="truncate text-xs text-slate-600">
                        {verdict.headline}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSelected ? "Voted" : "Vote"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* RESULTS */}
      {round.phase === "results" ? (
        <section className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5 text-center shadow-sm">
          <Crown className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
          <h3 className="mt-2 text-lg font-black text-slate-900">
            {winnerEntry
              ? `#${winnerEntry.playerCode} ${winnerEntry.nickname} Wins!`
              : "Round Complete!"}
          </h3>
          {winnerEntry ? (
            <p className="mt-1 text-sm font-semibold text-amber-900">
              {winnerEntry.voteCount} crowd vote{winnerEntry.voteCount === 1 ? "" : "s"}
              {game.config.bonusPointsEnabled
                ? ` · +${game.config.bonusPointsPerWin} Bonus Points`
                : ""}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-slate-600">
            Wait for the host to start Round {round.roundNumber + 1}, or check your Return Pass anytime.
          </p>
        </section>
      ) : null}
    </div>
  );
}
