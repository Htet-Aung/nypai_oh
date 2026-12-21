"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Check, Loader2, X } from "lucide-react";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { McqPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

// Kahoot-style: each answer has its own colour and 3D edge.
const TILE_TONES = ["btn3d-coral", "", "btn3d-gold", "btn3d-mint", "btn3d-coral", ""];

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
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;

  const handleSelectAndSubmit = async (optionId: string) => {
    if (isLocked || submitting || cooldownSec > 0) return;
    setSelectedId(optionId);
    setWrongId(null);
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onSubmit({ optionId });
      if (res.cooldownUntilMs) {
        setLocalCooldownUntil(res.cooldownUntilMs);
      }
      if (!res.ok) {
        setLocalError(res.errorMessage ?? "Could not submit your choice.");
      } else if (!res.isCorrect) {
        setWrongId(optionId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="font-display text-xl font-semibold leading-snug text-ink">{publicConfig.question}</p>

      {cooldownSec > 0 ? <CooldownBar seconds={cooldownSec} totalSeconds={5} label="Not quite! Try again in" /> : null}

      <div className="grid grid-cols-1 gap-3.5">
        {publicConfig.options.map((option, idx) => {
          const isSelected = selectedId === option.id;
          const isWinner = isSolved && isSelected;
          const isWrong = wrongId === option.id;
          const disabled = isLocked || submitting || cooldownSec > 0;
          const tone = isWinner ? "btn3d-mint" : TILE_TONES[idx % TILE_TONES.length];
          const dim = isSolved && !isSelected;

          return (
            <div key={option.id} className={isWrong ? "dq-shake" : ""}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => void handleSelectAndSubmit(option.id)}
                aria-pressed={isSelected}
                className={`btn3d ${tone} min-h-16 w-full justify-start gap-3 px-3.5 text-left ${
                  isSelected && !isWinner && !isWrong ? "outline outline-[3px] outline-offset-2 outline-white/80" : ""
                } ${dim ? "!opacity-35" : ""} ${isWinner ? "!opacity-100 !filter-none" : ""}`}
                style={{ "--lift": "5px" } as CSSProperties}
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-display text-lg font-bold shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] ${
                    isWrong ? "bg-coral text-white" : "bg-black/20"
                  }`}
                >
                  {isWinner ? (
                    <Check className="h-5 w-5" strokeWidth={3.5} aria-hidden="true" />
                  ) : isWrong ? (
                    <X className="h-5 w-5" strokeWidth={3.5} aria-label="Wrong answer" />
                  ) : (
                    LETTERS[idx] ?? idx + 1
                  )}
                </span>
                <span className="flex-1 font-body text-[15px] font-extrabold leading-snug">{option.text}</span>
                {submitting && isSelected ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" /> : null}
              </button>
            </div>
          );
        })}
      </div>

      {localError ? (
        <Notice tone="danger" role="alert">
          {localError}
        </Notice>
      ) : null}

      {isSolved ? <SolvedBanner /> : null}
    </div>
  );
}
