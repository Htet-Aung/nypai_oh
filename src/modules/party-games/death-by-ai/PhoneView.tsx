"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { CheckCircle2, Clock, Eye, Loader2, Send, ShieldCheck, ThumbsUp, Trophy } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Confetti, Notice, rise } from "@/components/quest/QuestUi";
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
  myVotedTargetId,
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
  const [seenSpotlights, setSeenSpotlights] = useState<string[]>([]);

  useEffect(() => {
    setDraftPlan(existingPlan);
    setFeedbackMsg(null);
    setErrorMsg(null);
  }, [round?.id, existingPlan]);

  useEffect(() => {
    setSeenSpotlights([]);
  }, [round?.id]);

  const spotlightId = round?.results.spotlightEntryId ?? null;
  useEffect(() => {
    if (round?.phase === "reveal" && spotlightId) {
      setSeenSpotlights((prev) =>
        prev.includes(spotlightId) ? prev : [...prev, spotlightId]
      );
    }
  }, [round?.phase, spotlightId]);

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
      <section className="clay dq-drop flex flex-col items-center p-6 text-center">
        <div className="dq-float">
          <ClayIcon name="flame" size={84} />
        </div>
        <h2 className="mt-2 text-2xl font-semibold text-ink">{game.title}</h2>
        <p className="mt-1 text-sm font-semibold text-ink-soft">
          Hang tight, the host is starting the next round.
        </p>
      </section>
    );
  }

  const remainingMs =
    round.phaseEndsAt != null ? Math.max(0, round.phaseEndsAt - tickNow) : null;
  const myVerdict = parseDeathByAiVerdict(myEntry?.verdict);
  const myEntryHidden =
    myEntry?.moderation?.hiddenByHost === true ||
    (myEntry?.moderation?.flaggedUnsafe === true &&
      myEntry?.moderation?.hiddenByHost !== false);
  const spotlightEntry = spotlightId
    ? entries.find((e) => e.id === spotlightId) ?? null
    : null;
  const canShowMyVerdict =
    Boolean(myEntry) &&
    Boolean(myVerdict) &&
    !myEntryHidden &&
    (!spotlightId || spotlightId === myEntry?.id || seenSpotlights.includes(myEntry?.id ?? ""));

  const winnerEntry = round.results.winnerEntryId
    ? entries.find((e) => e.id === round.results.winnerEntryId) ?? null
    : null;
  const topStandings = (round.results.leaderboard ?? []).slice(0, 3);
  const activeVoteId = myVotedTargetId ?? myEntry?.votedForEntryId ?? null;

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
    setFeedbackMsg("Plan locked in! Watch the big screen.");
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

  const urgent = remainingMs !== null && remainingMs <= 10_000;

  return (
    <div className="space-y-4">
      <section key={round.id} className="clay dq-drop relative overflow-hidden p-5">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-coral/25 blur-2xl" />
        <div className="relative flex items-center justify-between gap-2">
          <span className="pill">
            <span className="text-coral">Round {round.roundNumber}</span> · {prompt.category}
          </span>
          {remainingMs !== null ? (
            <span
              className={`dq-num inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${
                urgent ? "dq-urgent bg-coral text-white" : "bg-night-950/70 text-gold"
              }`}
              role="timer"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              {formatShortCountdown(remainingMs)}
            </span>
          ) : null}
        </div>

        <div className="relative mt-3 flex items-start gap-3">
          <span className="shrink-0">
            <ClayIcon name="skull" size={56} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-bold leading-tight text-ink">{prompt.title}</h2>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink-soft">{prompt.scenario}</p>
          </div>
        </div>
      </section>

      {errorMsg ? (
        <Notice tone="danger" role="alert" className="dq-shake">
          {errorMsg}
        </Notice>
      ) : null}

      {feedbackMsg ? (
        <Notice tone="success" icon={CheckCircle2} role="status">
          {feedbackMsg}
        </Notice>
      ) : null}

      {round.phase === "prompting" ? (
        <section className="clay-inset dq-rise p-5 text-center" style={rise(1)}>
          <p className="font-display text-xl font-semibold text-ink">Read the crisis on the big screen!</p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            Typing opens in a moment. Think of your wildest PG way to survive.
          </p>
        </section>
      ) : null}

      {round.phase === "submitting" ? (
        <form onSubmit={handlePlanSubmit} className="clay dq-rise space-y-3 p-5" style={rise(1)}>
          <div className="flex items-center justify-between">
            <label htmlFor="survival-plan-input" className="font-display text-lg font-semibold text-ink">
              How do you survive?
            </label>
            <span className="dq-num text-xs font-bold text-ink-muted">
              {draftPlan.length}/{prompt.maxChars}
            </span>
          </div>

          <textarea
            id="survival-plan-input"
            rows={3}
            maxLength={prompt.maxChars}
            value={draftPlan}
            onChange={(e) => setDraftPlan(e.target.value)}
            placeholder="e.g. Bribe the delivery robot with a USB-C cable and sprint to Block L…"
            className="clay-field resize-none text-[16px] font-semibold leading-relaxed"
          />

          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-mint" aria-hidden="true" />
            Keep it PG — parents &amp; lecturers are watching the big screen!
          </p>

          <button
            type="submit"
            disabled={submitting || draftPlan.trim().length < 2}
            className="btn3d btn3d-coral btn-shine w-full text-lg"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-5 w-5" aria-hidden="true" />
            )}
            {myEntry ? "Update my plan" : "Lock in my plan"}
          </button>
        </form>
      ) : null}

      {round.phase === "judging" ? (
        <section className="clay dq-rise flex flex-col items-center p-6 text-center" style={rise(1)}>
          <div className="dq-float" style={{ "--fd": "1.6s", "--r": "8deg" } as CSSProperties}>
            <ClayIcon name="robot" size={92} />
          </div>
          <p className="mt-2 font-display text-xl font-semibold text-ink">The AI is judging everyone…</p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">Eyes on the big screen for the reveal!</p>
          <span className="mt-4 flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-coral [animation-delay:-0.3s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-gold [animation-delay:-0.15s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-mint" />
          </span>
        </section>
      ) : null}

      {round.phase === "reveal" ? (
        myEntryHidden ? (
          <section className="clay-inset p-5 text-center">
            <p className="font-display text-lg font-bold text-ink">Your entry stayed off the big screen</p>
            <p className="mt-1 text-sm font-semibold text-ink-soft">
              Keep it PG next round so everyone can enjoy your story! You can still vote when voting opens.
            </p>
          </section>
        ) : canShowMyVerdict && myVerdict ? (
          <section
            className={`clay relative overflow-visible p-5 pt-14 text-center ${myVerdict.survived ? "glow-mint" : ""}`}
            style={
              myVerdict.survived
                ? undefined
                : { boxShadow: "0 0 0 2px #ff5d7d, 0 0 40px rgba(255,93,125,0.45)" }
            }
          >
            {myVerdict.survived ? <Confetti count={28} /> : null}
            <div className="dq-drop absolute -top-10 left-1/2 -translate-x-1/2">
              <ClayIcon name={myVerdict.survived ? "heart" : "skull"} size={92} />
            </div>
            <p
              className={`dq-stamp mx-auto inline-block rounded-2xl border-4 px-4 py-1 font-display text-3xl font-bold uppercase tracking-wide ${
                myVerdict.survived ? "border-mint text-mint" : "border-coral text-coral"
              }`}
              style={{ "--rot": myVerdict.survived ? "-6deg" : "6deg", "--delay": "350ms" } as CSSProperties}
            >
              {myVerdict.survived ? "Survived" : "Eliminated"}
            </p>
            <h3 className="mt-3 text-xl font-semibold text-ink">{myVerdict.headline}</h3>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink-soft">{myVerdict.story}</p>
          </section>
        ) : (
          <section className="clay dq-rise flex flex-col items-center p-6 text-center" style={rise(1)}>
            <Eye className="h-10 w-10 text-gold" aria-hidden="true" />
            <h3 className="mt-3 font-display text-xl font-semibold text-ink">
              Eyes on the big screen!
            </h3>
            {spotlightEntry ? (
              <p className="mt-1 text-sm font-bold text-gold">
                Now revealing: #{spotlightEntry.playerCode} {spotlightEntry.nickname}
              </p>
            ) : null}
            <p className="mt-2 text-xs font-semibold text-ink-muted">
              No spoilers on phones until your turn hits the stage!
            </p>
          </section>
        )
      ) : null}

      {round.phase === "voting" ? (
        <section className="space-y-3">
          <div className="px-1">
            <h3 className="font-display text-xl font-semibold text-ink">Vote for the funniest!</h3>
            <p className="mt-0.5 text-xs font-bold text-ink-muted">
              Everyone in the room can vote. Tap a player — you can change your vote anytime.
            </p>
          </div>

          <div className="space-y-2.5">
            {entries.map((entry, idx) => {
              const verdict = parseDeathByAiVerdict(entry.verdict);
              const isMine = myEntry?.id === entry.id;
              const disabledSelf = isMine && entries.length > 1;
              const isSelected = activeVoteId === entry.id;

              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={disabledSelf || votingId !== null}
                  onClick={() => void handleVoteClick(entry.id)}
                  aria-pressed={isSelected}
                  className={`clay-tile dq-rise flex min-h-16 w-full items-center gap-3 px-3 py-3 text-left transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected ? "glow-gold" : ""
                  }`}
                  style={rise(idx)}
                >
                  <span className="shrink-0">
                    <ClayIcon name={verdict?.survived === false ? "skull" : "heart"} size={40} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-extrabold text-ink">
                      {entry.nickname}
                      {isMine ? <span className="text-ink-muted"> (you)</span> : null}
                      <span className="dq-num ml-1.5 text-xs text-ink-muted">#{entry.playerCode}</span>
                    </span>
                    {verdict ? (
                      <span className="block truncate text-xs font-semibold text-ink-soft">
                        {verdict.headline}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold ${
                      isSelected ? "bg-gold text-[#3a2300]" : "bg-night-950/60 text-ink-soft"
                    }`}
                  >
                    {votingId === entry.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isSelected ? "Voted" : "Vote"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {round.phase === "results" ? (
        <div className="space-y-4">
          <section className="clay glow-gold relative overflow-visible p-5 pt-14 text-center">
            <Confetti count={30} />
            <div className="dq-drop absolute -top-10 left-1/2 -translate-x-1/2">
              <ClayIcon name="crown" size={92} />
            </div>
            <h3 className="text-2xl font-bold text-ink">
              {winnerEntry ? `${winnerEntry.nickname} wins!` : "Round over!"}
            </h3>
            {winnerEntry ? (
              <p className="mt-1 text-sm font-bold text-gold">
                <span className="dq-num">#{winnerEntry.playerCode}</span> · {winnerEntry.voteCount} vote
                {winnerEntry.voteCount === 1 ? "" : "s"}
                {game.config.bonusPointsEnabled ? ` · +${game.config.bonusPointsPerWin} bonus points` : ""}
              </p>
            ) : null}
            <p className="mt-3 text-xs font-semibold text-ink-muted">
              Wait for the host to start round {round.roundNumber + 1}, or check your Prize Pass anytime.
            </p>
          </section>

          {topStandings.length > 0 ? (
            <section className="clay-inset space-y-2 p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gold">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Top Survivors
              </p>
              {topStandings.map((row, idx) => (
                <div
                  key={row.playerId}
                  className="flex items-center justify-between text-sm font-bold text-ink"
                >
                  <span className="truncate">
                    <span className="dq-num mr-1.5 text-gold">#{idx + 1}</span>
                    {row.nickname}
                  </span>
                  <span className="dq-num shrink-0 text-mint">{row.points} pts</span>
                </div>
              ))}
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
