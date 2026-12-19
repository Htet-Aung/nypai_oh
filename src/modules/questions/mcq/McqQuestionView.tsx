"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { McqPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function McqQuestionView({
  publicConfig,
  isSolved,
  isExpired,
  isPaused,
  isRedeemed,
  cooldownUntilMs,
  lastSubmittedPayload,
  onSubmit,
}: QuestionClientModuleProps<McqPublicConfig>) {
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    lastSubmittedPayload && typeof lastSubmittedPayload.optionId === "string"
      ? lastSubmittedPayload.optionId
      : null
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
    !isLocked && !submitting && cooldownSec === 0 && selectedId !== null;

  const handleSelectAndSubmit = async (optionId: string) => {
    if (isLocked || submitting || cooldownSec > 0) return;
    setSelectedId(optionId);
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onSubmit({ optionId });
      if (res.cooldownUntilMs) {
        setLocalCooldownUntil(res.cooldownUntilMs);
      }
      if (!res.ok) {
        setLocalError(res.errorMessage ?? "Could not submit your choice.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-base font-semibold leading-snug text-[#1c1514]">
        {publicConfig.question}
      </p>

      {cooldownSec > 0 ? (
        <div className="space-y-1.5 rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-3.5 py-3">
          <div className="flex items-center justify-between text-sm font-semibold text-[#6b4407] tabular-nums">
            <span className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#b45309]" />
              Cooldown active
            </span>
            <span className="font-passport-mono">{cooldownSec}s</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#e5dac7]">
            <div
              className="h-full bg-[#b45309] transition-all duration-200"
              style={{ width: `${Math.min(100, (cooldownSec / 5) * 100)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5">
        {publicConfig.options.map((option, idx) => {
          const isSelected = selectedId === option.id;
          const letter = LETTERS[idx] ?? String(idx + 1);
          const disabled = isLocked || submitting || cooldownSec > 0;

          let cardClass =
            "border-[#d8cbb8] bg-white text-[#1c1514] hover:border-[#6b1426] hover:bg-[#faf6f0]";
          let badgeClass = "bg-[#f3ece0] text-[#4a3e3a] border-[#d8cbb8]";

          if (isSolved && isSelected) {
            cardClass = "border-[#166534] bg-[#f4fbf6] text-[#14532d]";
            badgeClass = "bg-[#166534] text-white border-[#166534]";
          } else if (isSelected) {
            cardClass = "border-[#6b1426] bg-[#fdf2f4] text-[#4a0c1b]";
            badgeClass = "bg-[#6b1426] text-[#f2cf78] border-[#6b1426]";
          }

          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => void handleSelectAndSubmit(option.id)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${cardClass}`}
            >
              <span
                className={`font-passport-mono flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${badgeClass}`}
              >
                {letter}
              </span>
              <span className="flex-1 text-sm font-medium leading-snug sm:text-base">
                {option.text}
              </span>
              {isSolved && isSelected ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#166534]" />
              ) : null}
            </button>
          );
        })}
      </div>

      {localError ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3.5 py-3 text-sm text-[#8a1c30]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b02a37]" />
          <span>{localError}</span>
        </div>
      ) : null}

      {!isSolved && !canSubmit && submitting ? (
        <p className="text-center text-sm font-medium text-[#6b1426]">
          Checking your answer...
        </p>
      ) : null}
    </div>
  );
}
