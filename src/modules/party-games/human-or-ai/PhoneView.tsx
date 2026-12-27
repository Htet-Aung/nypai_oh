"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { Confetti, Notice, rise } from "@/components/quest/QuestUi";
import {
  parseHumanOrAiPayload,
  parseHumanOrAiPrompt,
} from "@/modules/party-games/human-or-ai/schema";
import type { PartyPhoneProps } from "@/types/party-game";

function formatShortCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function HumanOrAiPhoneView({
  game,
  myEntry,
  serverNow,
  myVotedTargetId,
  onSubmitPlan,
  onVote,
}: PartyPhoneProps) {
  const round = game.currentRound;
  const prompt = useMemo(
    () => parseHumanOrAiPrompt(round?.prompt ?? {}),
    [round?.prompt]
  );

  const existingText = useMemo(
    () => (myEntry ? parseHumanOrAiPayload(myEntry.payload)?.responseText ?? "" : ""),
    [myEntry]
  );

  const [draft, setDraft] = useState(existingText);
  const [submitting, setSubmitting] = useState(false);
  const [votingCardId, setVotingCardId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tickNow, setTickNow] = useState(serverNow);

  useEffect(() => {
    setDraft(existingText);
    setFeedbackMsg(null);
    setErrorMsg(null);
  }, [round?.id, existingText]);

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
          <ClayIcon name="robot" size={84} />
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
  const urgent = remainingMs !== null && remainingMs <= 10_000;
  const lineup = round.results.lineup ?? [];
  const lineupPublished = round.results.lineupPublishedToTv === true;
  const myEntryHidden =
    myEntry?.moderation?.hiddenByHost === true ||
    (myEntry?.moderation?.flaggedUnsafe === true &&
      myEntry?.moderation?.hiddenByHost !== false);
  const activeVoteId = myVotedTargetId ?? round.results.myVotedTargetId ?? null;
  const aiCardId = round.results.aiCardId ?? null;
  const aiCard = aiCardId ? lineup.find((c) => c.cardId === aiCardId) ?? null : null;
  const myCard = lineup.find((c) => c.isMine) ?? null;
  const caughtAi = Boolean(activeVoteId && aiCardId && activeVoteId === aiCardId);
  const topStandings = (round.results.leaderboard ?? []).slice(0, 3);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = draft.trim();
    if (trimmed.length < 2) {
      setErrorMsg("Enter at least 2 characters for your answer.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    const res = await onSubmitPlan({ responseText: trimmed });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? "Could not save your answer. Try again.");
      return;
    }
    setFeedbackMsg("Answer locked in! Can you fool the room?");
  }

  async function handleVote(cardId: string) {
    if (votingCardId) return;
    setVotingCardId(cardId);
    setErrorMsg(null);
    const res = await onVote(cardId);
    setVotingCardId(null);
    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? "Could not submit vote.");
    }
  }

  return (
    <div className="space-y-4">
      <section key={round.id} className="clay dq-drop relative overflow-hidden p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-sky/25 blur-2xl"
        />
        <div className="relative flex items-center justify-between gap-2">
          <span className="pill">
            <span className="text-sky">Round {round.roundNumber}</span> · {prompt.category}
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
            <ClayIcon name="robot" size={56} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-bold leading-tight text-ink">{prompt.title}</h2>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink-soft">
              {prompt.prompt}
            </p>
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
          <p className="font-display text-xl font-semibold text-ink">Get ready to bluff!</p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            One secret AI impostor will hide among the real answers.
          </p>
        </section>
      ) : null}

      {round.phase === "submitting" ? (
        <form onSubmit={handleSubmit} className="clay dq-rise space-y-3 p-5" style={rise(1)}>
          <div className="flex items-center justify-between">
            <label htmlFor="hai-answer-input" className="font-display text-lg font-semibold text-ink">
              Your witty answer
            </label>
            <span className="dq-num text-xs font-bold text-ink-muted">
              {draft.length}/{prompt.maxChars}
            </span>
          </div>

          <textarea
            id="hai-answer-input"
            rows={3}
            maxLength={prompt.maxChars}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write something casual and human…"
            className="clay-field resize-none text-[16px] font-semibold leading-relaxed"
          />

          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-mint" aria-hidden="true" />
            Keep it PG — parents &amp; lecturers are watching the big screen!
          </p>

          <button
            type="submit"
            disabled={submitting || draft.trim().length < 2}
            className="btn3d btn3d-gold btn-shine w-full text-lg"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-5 w-5" aria-hidden="true" />
            )}
            {myEntry ? "Update my answer" : "Lock in my answer"}
          </button>
        </form>
      ) : null}

      {round.phase === "judging" || (round.phase === "reveal" && !lineupPublished) ? (
        <section className="clay dq-rise flex flex-col items-center p-6 text-center" style={rise(1)}>
          <div className="dq-float" style={{ "--fd": "1.8s", "--r": "6deg" } as CSSProperties}>
            <ClayIcon name="shield" size={88} />
          </div>
          <p className="mt-2 font-display text-xl font-semibold text-ink">
            AI is writing its bluff &amp; host is checking the lineup…
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            {myEntryHidden
              ? "Your answer stayed off the big screen to keep things PG. You can still vote when it opens!"
              : "Watch the big screen — anonymous cards A–F drop any second!"}
          </p>
        </section>
      ) : null}

      {round.phase === "reveal" && lineupPublished ? (
        <section className="space-y-3">
          <div className="px-1">
            <h3 className="font-display text-xl font-semibold text-ink">
              Read the lineup!
            </h3>
            <p className="text-xs font-bold text-ink-muted">
              Voting opens soon — spot which card sounds like the AI.
            </p>
          </div>
          <div className="space-y-2.5">
            {lineup.map((card, idx) => (
              <div
                key={card.cardId}
                className="clay-inset dq-rise flex items-start gap-3 px-4 py-3"
                style={rise(idx)}
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky/20 font-display text-base font-bold text-sky">
                  {card.slotLabel}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">&ldquo;{card.text}&rdquo;</p>
                  {card.isMine ? (
                    <span className="mt-1 inline-block text-[11px] font-extrabold text-mint">
                      (Your answer)
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {round.phase === "voting" ? (
        <section className="space-y-3">
          <div className="px-1">
            <h3 className="font-display text-xl font-semibold text-ink">
              Which card is the AI Impostor?
            </h3>
            <p className="mt-0.5 text-xs font-bold text-ink-muted">
              Everyone in the room can vote! Catch the AI for +100 pts.
            </p>
          </div>

          <div className="space-y-2.5">
            {lineup.map((card, idx) => {
              const disabledSelf = card.isMine === true && lineup.length > 1;
              const isSelected = activeVoteId === card.cardId;
              return (
                <button
                  key={card.cardId}
                  type="button"
                  disabled={disabledSelf || votingCardId !== null}
                  onClick={() => void handleVote(card.cardId)}
                  aria-pressed={isSelected}
                  className={`clay-tile dq-rise flex min-h-16 w-full items-center gap-3 px-3.5 py-3 text-left transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 ${
                    isSelected ? "glow-gold" : ""
                  }`}
                  style={rise(idx)}
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky/20 font-display text-lg font-bold text-sky">
                    {card.slotLabel}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug text-ink">
                      &ldquo;{card.text}&rdquo;
                    </span>
                    {card.isMine ? (
                      <span className="mt-0.5 block text-[11px] font-extrabold text-mint">
                        (Your answer — hope it tricks the crowd!)
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold ${
                      isSelected ? "bg-gold text-[#3a2300]" : "bg-night-950/60 text-ink-soft"
                    }`}
                  >
                    {votingCardId === card.cardId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isSelected ? "Accused" : "Vote"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {round.phase === "results" ? (
        <div className="space-y-4">
          <section
            className={`clay relative overflow-visible p-5 pt-14 text-center ${
              caughtAi ? "glow-mint" : ""
            }`}
            style={
              !caughtAi && activeVoteId
                ? { boxShadow: "0 0 0 2px #ff5d7d, 0 0 36px rgba(255,93,125,0.4)" }
                : undefined
            }
          >
            {caughtAi ? <Confetti count={28} /> : null}
            <div className="dq-drop absolute -top-10 left-1/2 -translate-x-1/2">
              <ClayIcon name={caughtAi ? "trophy" : "robot"} size={88} />
            </div>
            <h3 className="text-2xl font-bold text-ink">
              {activeVoteId
                ? caughtAi
                  ? "You Caught the AI! +100"
                  : "Fooled by the Bot!"
                : `Card ${aiCard?.slotLabel ?? "?"} Was the AI!`}
            </h3>
            {aiCard ? (
              <p className="clay-inset mt-3 px-4 py-2.5 text-sm font-semibold text-ink-soft">
                <Bot className="mr-1.5 inline h-4 w-4 text-coral" aria-hidden="true" />
                Card {aiCard.slotLabel}: &ldquo;{aiCard.text}&rdquo;
              </p>
            ) : null}
            {myCard && myCard.voteCount > 0 ? (
              <p className="mt-3 text-sm font-extrabold text-gold">
                Nice bluff! Your answer fooled {myCard.voteCount} player
                {myCard.voteCount === 1 ? "" : "s"} (+{myCard.voteCount * 50} pts)
              </p>
            ) : null}
          </section>

          {topStandings.length > 0 ? (
            <section className="clay-inset space-y-2 p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gold">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Top Standings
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
