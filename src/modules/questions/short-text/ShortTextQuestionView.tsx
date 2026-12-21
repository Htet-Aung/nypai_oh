"use client";

import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import type { ShortTextPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

export function ShortTextQuestionView({
  assignmentId,
  publicConfig,
  isSolved,
  isExpired,
  isPaused,
  isRedeemed,
  cooldownUntilMs,
  lastSubmittedPayload,
  onSubmit,
}: QuestionClientModuleProps<ShortTextPublicConfig>) {
  const [answer, setAnswer] = useState<string>(() =>
    lastSubmittedPayload && typeof lastSubmittedPayload.answer === "string" ? lastSubmittedPayload.answer : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [wrongPulse, setWrongPulse] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;
  const canSubmit = !isLocked && !submitting && cooldownSec === 0 && answer.trim().length > 0;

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
        setLocalError(res.errorMessage ?? "Could not submit your answer.");
      } else if (!res.isCorrect) {
        setWrongPulse((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor={`short-text-${assignmentId}`} className="mb-2 block px-1 font-display text-lg font-semibold text-ink">
          Secret word
        </label>
        <div key={wrongPulse} className={wrongPulse > 0 ? "dq-shake" : ""}>
          <input
            id={`short-text-${assignmentId}`}
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={isLocked || submitting}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={publicConfig.inputPlaceholder || "Type the keyword…"}
            className={`clay-field dq-num h-16 text-center text-2xl font-bold uppercase tracking-[0.18em] placeholder:text-base placeholder:normal-case placeholder:tracking-normal ${
              isSolved ? "!border-mint text-mint" : ""
            }`}
          />
        </div>
        {publicConfig.helperText ? (
          <p className="mt-2 px-1 text-center text-xs font-bold text-ink-muted">{publicConfig.helperText}</p>
        ) : null}
      </div>

      {localError ? (
        <Notice tone="danger" role="alert">
          {localError}
        </Notice>
      ) : null}

      {cooldownSec > 0 ? <CooldownBar seconds={cooldownSec} totalSeconds={5} label="Not quite! Try again in" /> : null}

      {isSolved ? (
        <SolvedBanner />
      ) : (
        <button type="submit" disabled={!canSubmit} className="btn3d btn3d-gold w-full text-lg">
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
          {submitting ? "Checking…" : "Unlock"}
        </button>
      )}
    </form>
  );
}
