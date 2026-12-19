"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  GripVertical,
  Send,
} from "lucide-react";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { DragOrderPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

export function DragOrderQuestionView({
  publicConfig,
  isSolved,
  isExpired,
  isPaused,
  isRedeemed,
  cooldownUntilMs,
  lastSubmittedPayload,
  onSubmit,
}: QuestionClientModuleProps<DragOrderPublicConfig>) {
  const itemById = new Map(publicConfig.items.map((item) => [item.id, item]));

  const [orderedIds, setOrderedIds] = useState<string[]>(() => {
    if (
      lastSubmittedPayload &&
      Array.isArray(lastSubmittedPayload.orderedIds) &&
      lastSubmittedPayload.orderedIds.length === publicConfig.items.length
    ) {
      const valid = (lastSubmittedPayload.orderedIds as unknown[]).every(
        (id) => typeof id === "string" && itemById.has(id)
      );
      if (valid) {
        return [...(lastSubmittedPayload.orderedIds as string[])];
      }
    }
    return publicConfig.items.map((item) => item.id);
  });

  const [dragIndex, setDragIndex] = useState<number | null>(null);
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
  const canSubmit = !isLocked && !submitting && cooldownSec === 0;

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (isLocked) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= orderedIds.length ||
      toIndex >= orderedIds.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    setOrderedIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onSubmit({ orderedIds });
      if (res.cooldownUntilMs) {
        setLocalCooldownUntil(res.cooldownUntilMs);
      }
      if (!res.ok) {
        setLocalError(res.errorMessage ?? "Could not submit your sequence.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <p className="text-base font-semibold leading-snug text-[#1c1514]">
          {publicConfig.prompt}
        </p>
        <p className="text-xs text-[#6f615b]">
          Use the Up/Down buttons or drag rows into the right order from first to last.
        </p>
      </div>

      <ol className="space-y-2.5">
        {orderedIds.map((id, index) => {
          const item = itemById.get(id);
          if (!item) return null;

          return (
            <li
              key={id}
              draggable={!isLocked}
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                if (!isLocked) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) {
                  moveItem(dragIndex, index);
                }
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`flex items-center gap-2 rounded-xl border-2 bg-white p-2.5 transition-colors ${
                dragIndex === index
                  ? "border-[#6b1426] bg-[#fdf2f4]"
                  : isSolved
                    ? "border-[#86c9a0] bg-[#f4fbf6]"
                    : "border-[#e5dac7]"
              }`}
            >
              <div className="flex shrink-0 items-center gap-1.5 text-[#8c7b72]">
                <GripVertical className="h-4 w-4" aria-hidden="true" />
                <span className="font-passport-mono flex h-7 w-7 items-center justify-center rounded-lg bg-[#f3ece0] text-xs font-bold text-[#4a3e3a] tabular-nums">
                  {index + 1}
                </span>
              </div>

              <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-[#1c1514]">
                {item.text}
              </span>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={isLocked || index === 0}
                  onClick={() => moveItem(index, index - 1)}
                  aria-label={`Move "${item.text}" up`}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#d8cbb8] bg-[#faf6f0] text-[#4a3e3a] hover:bg-[#f3ece0] active:bg-[#eadcc8] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={isLocked || index === orderedIds.length - 1}
                  onClick={() => moveItem(index, index + 1)}
                  aria-label={`Move "${item.text}" down`}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#d8cbb8] bg-[#faf6f0] text-[#4a3e3a] hover:bg-[#f3ece0] active:bg-[#eadcc8] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {localError ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3.5 py-3 text-sm text-[#8a1c30]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b02a37]" />
          <span>{localError}</span>
        </div>
      ) : null}

      {cooldownSec > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-3.5 py-2.5 text-sm font-medium text-[#6b4407] tabular-nums">
          <Clock className="h-4 w-4 shrink-0 text-[#b45309]" />
          <span>Cooldown active: try again in {cooldownSec}s</span>
        </div>
      ) : null}

      {isSolved ? (
        <div className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#b7dfc5] bg-[#f4fbf6] px-4 py-3 text-sm font-semibold text-[#166534]">
          <CheckCircle2 className="h-5 w-5" />
          <span>Sequence Solved!</span>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!canSubmit}
          className="passport-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? "Checking..." : "Submit Order"}</span>
        </button>
      )}
    </form>
  );
}
