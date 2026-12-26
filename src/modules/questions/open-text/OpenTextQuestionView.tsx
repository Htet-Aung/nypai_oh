"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { CooldownBar, QuestionSign } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { OpenTextPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

export function OpenTextQuestionView({
  assignmentId,
  publicConfig,
  isSolved,
  isExpired,
  isPaused,
  isRedeemed,
  cooldownUntilMs,
  attemptsLeft,
  lastSubmittedPayload,
  onSubmit,
}: QuestionClientModuleProps<OpenTextPublicConfig>) {
  const draftKey = `dq_draft_${assignmentId}`;
  const minChars = publicConfig.minChars ?? 15;
  const maxChars = publicConfig.maxChars ?? 500;

  const initialAnswer = (() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(draftKey);
        if (saved !== null) return saved;
      } catch {
        // Ignore storage errors
      }
    }
    if (lastSubmittedPayload && typeof lastSubmittedPayload.answer === "string") {
      return lastSubmittedPayload.answer;
    }
    return "";
  })();

  const [answer, setAnswer] = useState<string>(initialAnswer);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  // Autosave draft to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(draftKey, answer);
    } catch {
      // Ignore quota errors
    }
  }, [answer, draftKey]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const trimmedLen = answer.trim().length;
  const isOutOfTries = attemptsLeft === 0;
  const isLocked = isExpired || isPaused || isRedeemed || isOutOfTries;
  const isTooShort = trimmedLen < minChars;
  const isTooLong = trimmedLen > maxChars;
  const canSubmit = !isLocked && !submitting && cooldownSec === 0 && !isTooShort && !isTooLong;

  // Power meter: fills to "ready" at the minimum, then keeps growing toward a detailed answer.
  const detailTarget = Math.min(maxChars, Math.max(minChars * 6, 120));
  const meterPct = Math.min(100, Math.round((trimmedLen / detailTarget) * 100));
  const meterLabel = isTooLong
    ? "Too long"
    : isTooShort
      ? `${minChars - trimmedLen} more letters`
      : meterPct >= 100
        ? "Super detailed!"
        : meterPct >= 50
          ? "Good detail"
          : "Ready to send";

  const triesText =
    attemptsLeft === null
      ? "You can improve it and send again."
      : attemptsLeft === 0
        ? "You've used all your tries here."
        : `You have ${attemptsLeft} ${attemptsLeft === 1 ? "try" : "tries"} left. Your best score counts.`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onSubmit({ answer: answer.trim() });
      if (res.cooldownUntilMs) {
        setLocalCooldownUntil(res.cooldownUntilMs);
      }
      if (!res.ok) {
        setLocalError(res.errorMessage ?? "Could not submit your response.");
      } else if (res.isCorrect && typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          // Ignore
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <QuestionSign htmlFor={`open-text-${assignmentId}`}>Tell us what you found</QuestionSign>

      {publicConfig.checklist?.length ? (
        <div className="px-1">
          <p className="text-[13px] font-bold text-ink-soft">Include both for a high score:</p>
          <ol className="mt-2 space-y-2">
            {publicConfig.checklist.map((point, i) => (
              <li key={point} className="flex gap-2.5 text-[15px] font-bold leading-snug text-ink">
                <span className="dq-num text-gold">{i + 1}</span>
                {point}
              </li>
            ))}
          </ol>
        </div>
      ) : publicConfig.guidanceTip ? (
        <Notice tone="info" icon={Sparkles}>
          {publicConfig.guidanceTip}
        </Notice>
      ) : null}

      <textarea
        id={`open-text-${assignmentId}`}
        rows={5}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        disabled={isLocked || submitting}
        maxLength={maxChars + 50}
        placeholder={publicConfig.promptPlaceholder || "Share what you discovered at this booth…"}
        className="clay-field resize-none text-[16px] font-semibold leading-relaxed"
      />

      <div>
        <div className="flex items-center justify-between px-1 text-xs font-extrabold">
          <span className={isTooLong ? "text-coral" : isTooShort ? "text-ink-muted" : "text-mint"}>{meterLabel}</span>
          <span className="dq-num text-ink-muted">
            {trimmedLen}/{maxChars}
          </span>
        </div>
        <div className={`track mt-1.5 h-3 ${isTooLong ? "" : isTooShort ? "track-gold" : "track-mint"}`}>
          <i style={{ width: `calc(${Math.max(meterPct, 3)}% - 4px)`, transition: "width 220ms ease-out" }} />
        </div>
        <p className="mt-2 px-1 text-xs font-semibold text-ink-muted">
          {triesText}
        </p>
      </div>

      {localError ? (
        <Notice tone="danger" role="alert">
          {localError}
        </Notice>
      ) : null}

      {cooldownSec > 0 ? <CooldownBar seconds={cooldownSec} totalSeconds={3} label="Ready again in" /> : null}

      <button type="submit" disabled={!canSubmit} className="btn3d btn3d-gold w-full text-lg">
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            The AI is reading…
          </>
        ) : (
          <>
            {isOutOfTries ? "No tries left" : isSolved ? "Send a better answer" : "Send my answer"}
          </>
        )}
      </button>
    </form>
  );
}
