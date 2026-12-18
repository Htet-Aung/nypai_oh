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
          className="mb-1.5 block text-sm font-semibold text-slate-900"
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
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
        />
        {publicConfig.helperText ? (
          <p className="mt-1.5 text-xs text-slate-600">
            {publicConfig.helperText}
          </p>
        ) : null}
      </div>

      {localError ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{localError}</span>
        </div>
      ) : null}

      {cooldownSec > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900 tabular-nums">
          <Clock className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Wrong answer cooldown: try again in {cooldownSec}s</span>
        </div>
      ) : null}

      {isSolved ? (
        <div className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5" />
          <span>Solved!</span>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!canSubmit}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? "Checking..." : "Submit Answer"}</span>
        </button>
      )}
    </form>
  );
}
