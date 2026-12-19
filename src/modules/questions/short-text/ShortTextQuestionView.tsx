"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Send } from "lucide-react";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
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
    lastSubmittedPayload && typeof lastSubmittedPayload.answer === "string"
      ? lastSubmittedPayload.answer
      : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(
    cooldownUntilMs
  );

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;
  const canSubmit =
    !isLocked && !submitting && cooldownSec === 0 && answer.trim().length > 0;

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
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor={`short-text-${assignmentId}`}
          className="mb-1.5 block text-sm font-bold text-[#1c1514]"
        >
          Your Answer
        </label>
        <input
          id={`short-text-${assignmentId}`}
          type="text"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          disabled={isLocked || submitting}
          maxLength={120}
          autoComplete="off"
          placeholder={
            publicConfig.inputPlaceholder ||
            "Enter your answer or booth keyword..."
          }
          className="min-h-12 w-full rounded-xl border border-[#d8cbb8] bg-white px-3.5 py-2.5 text-base text-[#1c1514] placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:ring-2 focus:ring-[#6b1426]/20 focus:outline-none disabled:bg-[#f3ece0] disabled:text-[#6f615b]"
        />
        {publicConfig.helperText ? (
          <p className="mt-1.5 text-xs text-[#6f615b]">
            {publicConfig.helperText}
          </p>
        ) : null}
      </div>

      {localError ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3.5 py-3 text-sm text-[#8a1c30]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b02a37]" />
          <span>{localError}</span>
        </div>
      ) : null}

      {cooldownSec > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-3.5 py-2.5 text-sm font-medium text-[#6b4407] tabular-nums">
          <Clock className="h-4 w-4 shrink-0 text-[#b45309]" />
          <span>Wrong answer cooldown: try again in {cooldownSec}s</span>
        </div>
      ) : null}

      {isSolved ? (
        <div className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#b7dfc5] bg-[#f4fbf6] px-4 py-3 text-sm font-semibold text-[#166534]">
          <CheckCircle2 className="h-5 w-5" />
          <span>Stamped &amp; Verified!</span>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!canSubmit}
          className="passport-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? "Checking..." : "Submit Answer"}</span>
        </button>
      )}
    </form>
  );
}
