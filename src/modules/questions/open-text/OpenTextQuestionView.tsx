"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Send, Sparkles } from "lucide-react";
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
    if (
      lastSubmittedPayload &&
      typeof lastSubmittedPayload.answer === "string"
    ) {
      return lastSubmittedPayload.answer;
    }
    return "";
  })();

  const [answer, setAnswer] = useState<string>(initialAnswer);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(
    cooldownUntilMs
  );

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
  const isLocked = isExpired || isPaused || isRedeemed;
  const isTooShort = trimmedLen < minChars;
  const isTooLong = trimmedLen > maxChars;
  const canSubmit =
    !isLocked && !submitting && cooldownSec === 0 && !isTooShort && !isTooLong;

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
      {publicConfig.guidanceTip ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#d4a843]/70 bg-[#fdf5e6] px-3.5 py-3 text-sm text-[#4a0c1b]">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#8c6b32]" />
          <p className="leading-snug">{publicConfig.guidanceTip}</p>
        </div>
      ) : null}

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor={`open-text-${assignmentId}`}
            className="text-sm font-bold text-[#1c1514]"
          >
            Your Response
          </label>
          <span
            className={`font-passport-mono text-xs font-medium tabular-nums ${
              isTooLong
                ? "text-[#b02a37]"
                : isTooShort
                  ? "text-[#6f615b]"
                  : "text-[#166534]"
            }`}
          >
            {trimmedLen} / {maxChars} chars
            {isTooShort ? ` (min ${minChars})` : ""}
          </span>
        </div>

        <textarea
          id={`open-text-${assignmentId}`}
          rows={5}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          disabled={isLocked || submitting}
          maxLength={maxChars + 50}
          placeholder={
            publicConfig.promptPlaceholder ||
            "Share what you discovered at this booth..."
          }
          className="w-full rounded-xl border border-[#d8cbb8] bg-white px-3.5 py-3 text-base text-[#1c1514] placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:ring-2 focus:ring-[#6b1426]/20 focus:outline-none disabled:bg-[#f3ece0] disabled:text-[#6f615b]"
        />

        <p className="mt-1.5 text-xs text-[#6f615b]">
          Drafts autosave on your phone. You can revise and resubmit (up to 5 attempts) to improve your score.
        </p>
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
          <span>Please wait {cooldownSec}s before resubmitting.</span>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit}
        className="passport-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? (
          <span>Grading your response...</span>
        ) : isSolved ? (
          <>
            <CheckCircle2 className="h-5 w-5" />
            <span>Submit Revised Response</span>
          </>
        ) : (
          <>
            <Send className="h-5 w-5" />
            <span>Submit Response</span>
          </>
        )}
      </button>
    </form>
  );
}
