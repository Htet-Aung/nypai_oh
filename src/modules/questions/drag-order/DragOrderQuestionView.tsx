"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, Loader2, Send } from "lucide-react";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { DragOrderPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

const RUNG_COLORS = ["#ffcf3f", "#ffb02e", "#ff9f43", "#ff7d6b", "#ff5d7d", "#d86bff", "#a493ff", "#5673ff"];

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
  const [wrongPulse, setWrongPulse] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  // FLIP animation: rows glide to their new slot instead of jumping.
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const prevRects = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nextRects = new Map<string, DOMRect>();
    rowRefs.current.forEach((el, id) => {
      const rect = el.getBoundingClientRect();
      nextRects.set(id, rect);
      const prev = prevRects.current.get(id);
      if (!reduce && prev && Math.abs(prev.top - rect.top) > 1) {
        el.animate(
          [
            { transform: `translateY(${prev.top - rect.top}px) scale(1.03)` },
            { transform: "none" },
          ],
          { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
        );
      }
    });
    prevRects.current = nextRects;
  }, [orderedIds]);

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
        <p className="font-display text-xl font-semibold leading-snug text-ink">{publicConfig.prompt}</p>
        <p className="mt-1 text-xs font-bold text-ink-muted">
          First at the top, last at the bottom. Use the arrows, or drag a row.
        </p>
      </div>

      <ol key={wrongPulse} className={`space-y-2.5 ${wrongPulse > 0 ? "dq-shake" : ""}`}>
        {orderedIds.map((id, index) => {
          const item = itemById.get(id);
          if (!item) return null;
          const rung = isSolved ? "#3ee0a1" : RUNG_COLORS[Math.min(index, RUNG_COLORS.length - 1)];

          return (
            <li
              key={id}
              ref={(el) => {
                if (el) rowRefs.current.set(id, el);
                else rowRefs.current.delete(id);
              }}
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
              className={`clay-tile relative flex items-center gap-2.5 py-2 pl-2 pr-1.5 ${
                dragIndex === index ? "opacity-60" : ""
              } ${isSolved ? "glow-mint" : ""}`}
            >
              <span className="flex shrink-0 items-center gap-0.5">
                {!isLocked ? <GripVertical className="h-4 w-4 text-ink-muted" aria-hidden="true" /> : null}
                <span
                  className="grid h-10 w-10 place-items-center rounded-xl font-display text-lg font-bold text-night-950 shadow-[inset_0_-3px_0_rgba(0,0,0,0.25),inset_0_2px_0_rgba(255,255,255,0.55),0_4px_10px_-4px_rgba(0,0,0,0.6)]"
                  style={{ background: rung }}
                >
                  {index + 1}
                </span>
              </span>

              <span className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-ink">{item.text}</span>

              <span className={`shrink-0 flex-col gap-1 ${isSolved ? "hidden" : "flex"}`}>
                <button
                  type="button"
                  disabled={isLocked || index === 0}
                  onClick={() => moveItem(index, index - 1)}
                  aria-label={`Move "${item.text}" up`}
                  className="btn3d btn3d-ghost btn-round !h-11 !w-11"
                  style={{ "--lift": "3px" } as React.CSSProperties}
                >
                  <ChevronUp className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={isLocked || index === orderedIds.length - 1}
                  onClick={() => moveItem(index, index + 1)}
                  aria-label={`Move "${item.text}" down`}
                  className="btn3d btn3d-ghost btn-round !h-11 !w-11"
                  style={{ "--lift": "3px" } as React.CSSProperties}
                >
                  <ChevronDown className="h-5 w-5" aria-hidden="true" />
                </button>
              </span>
            </li>
          );
        })}
      </ol>

      {localError ? (
        <Notice tone="danger" role="alert">
          {localError}
        </Notice>
      ) : null}

      {cooldownSec > 0 ? <CooldownBar seconds={cooldownSec} totalSeconds={5} label="Not quite! Try again in" /> : null}

      {isSolved ? (
        <SolvedBanner text="Perfect order!" />
      ) : (
        <button type="submit" disabled={!canSubmit} className="btn3d btn3d-gold w-full text-lg">
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
          {submitting ? "Checking…" : "Lock in this order"}
        </button>
      )}
    </form>
  );
}
