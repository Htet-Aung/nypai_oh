"use client";

import { useEffect, useState } from "react";
import { Loader2, Send, X } from "lucide-react";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { DragMatchPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

// Each left item owns a colour; its matched partner wears the same colour.
const PAIR_COLORS = ["#ffcf3f", "#4cc9ff", "#ff5d7d", "#3ee0a1", "#a493ff", "#ff9f43"];

export function DragMatchQuestionView({
  publicConfig,
  isSolved,
  isExpired,
  isPaused,
  isRedeemed,
  cooldownUntilMs,
  lastSubmittedPayload,
  onSubmit,
}: QuestionClientModuleProps<DragMatchPublicConfig>) {
  const [pairs, setPairs] = useState<Record<string, string>>(() => {
    if (
      lastSubmittedPayload &&
      lastSubmittedPayload.pairs &&
      typeof lastSubmittedPayload.pairs === "object" &&
      !Array.isArray(lastSubmittedPayload.pairs)
    ) {
      return { ...(lastSubmittedPayload.pairs as Record<string, string>) };
    }
    return {};
  });

  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [draggedLeftId, setDraggedLeftId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [wrongPulse, setWrongPulse] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;

  const assignPair = (leftId: string, rightId: string) => {
    if (isLocked) return;
    setPairs((prev) => {
      const next = { ...prev };
      // Keep pairs one-to-one: a right item can only belong to one left item.
      for (const [k, v] of Object.entries(next)) {
        if (v === rightId) {
          delete next[k];
        }
      }
      next[leftId] = rightId;
      return next;
    });
    setSelectedLeftId(null);
  };

  const clearPair = (leftId: string) => {
    if (isLocked) return;
    setPairs((prev) => {
      const next = { ...prev };
      delete next[leftId];
      return next;
    });
  };

  const pairedCount = Object.keys(pairs).length;
  const totalLeft = publicConfig.leftItems.length;
  const allPaired = pairedCount === totalLeft;
  const canSubmit = !isLocked && !submitting && cooldownSec === 0 && allPaired;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onSubmit({ pairs });
      if (res.cooldownUntilMs) {
        setLocalCooldownUntil(res.cooldownUntilMs);
      }
      if (!res.ok) {
        setLocalError(res.errorMessage ?? "Could not submit your matches.");
      } else if (!res.isCorrect) {
        setWrongPulse((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const colorOfLeft = new Map(publicConfig.leftItems.map((item, i) => [item.id, PAIR_COLORS[i % PAIR_COLORS.length]]));
  const leftIndexOfRight = new Map<string, number>();
  publicConfig.leftItems.forEach((item, index) => {
    const rId = pairs[item.id];
    if (rId) leftIndexOfRight.set(rId, index);
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <p className="font-display text-xl font-semibold leading-snug text-ink">{publicConfig.prompt}</p>
        <p className="mt-1 text-xs font-bold text-ink-muted">
          Tap a coloured card, then tap its match. You can drag too. Tap × to undo.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <div className="track track-gold flex-1">
          <i style={{ width: `calc(${Math.max((pairedCount / Math.max(1, totalLeft)) * 100, 6)}% - 4px)` }} />
        </div>
        <span className="dq-num text-sm font-bold text-gold">
          {pairedCount}/{totalLeft}
        </span>
      </div>

      <div key={wrongPulse} className={`space-y-2.5 ${wrongPulse > 0 ? "dq-shake" : ""}`}>
        {publicConfig.leftItems.map((left, idx) => {
          const color = colorOfLeft.get(left.id) ?? "#ffcf3f";
          const matchedRight = pairs[left.id]
            ? publicConfig.rightItems.find((r) => r.id === pairs[left.id]) ?? null
            : null;
          const isSelected = selectedLeftId === left.id;

          return (
            <div
              key={left.id}
              draggable={!isLocked}
              onDragStart={() => setDraggedLeftId(left.id)}
              onDragEnd={() => setDraggedLeftId(null)}
              className={`clay-tile p-2 transition-transform duration-200 ${isSelected ? "scale-[1.02]" : ""}`}
              style={isSelected ? { boxShadow: `0 0 0 3px ${color}, 0 0 22px ${color}88` } : undefined}
            >
              <button
                type="button"
                disabled={isLocked}
                aria-pressed={isSelected}
                onClick={() => setSelectedLeftId((prev) => (prev === left.id ? null : left.id))}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-1.5 text-left"
              >
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-night-950 shadow-[inset_0_-3px_0_rgba(0,0,0,0.25),inset_0_2px_0_rgba(255,255,255,0.5)]"
                  style={{ background: color }}
                >
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-extrabold leading-snug text-ink">{left.text}</span>
                {!matchedRight && isSelected ? (
                  <span className="shrink-0 pr-1 text-xs font-extrabold text-gold">Tap a match ↓</span>
                ) : null}
              </button>

              {matchedRight ? (
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => clearPair(left.id)}
                  aria-label={`Undo match with ${matchedRight.text}`}
                  className="dq-stamp mt-1.5 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-[13px] font-extrabold text-night-950 disabled:opacity-90"
                  style={{ background: color, "--rot": "0deg" } as React.CSSProperties}
                >
                  <span>{matchedRight.text}</span>
                  {!isLocked ? <X className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3 px-1" aria-hidden="true">
        <span className="h-px flex-1 bg-white/15" />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">matches</span>
        <span className="h-px flex-1 bg-white/15" />
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {publicConfig.rightItems.map((right) => {
          const leftIdx = leftIndexOfRight.get(right.id);
          const pairColor = leftIdx !== undefined ? PAIR_COLORS[leftIdx % PAIR_COLORS.length] : null;
          const canTapTarget = !isLocked && selectedLeftId !== null;

          return (
            <button
              key={right.id}
              type="button"
              disabled={isLocked}
              onClick={() => {
                if (selectedLeftId) {
                  assignPair(selectedLeftId, right.id);
                }
              }}
              onDragOver={(e) => {
                if (!isLocked) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedLeftId) {
                  assignPair(draggedLeftId, right.id);
                  setDraggedLeftId(null);
                }
              }}
              className={`clay-inset flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-all duration-200 disabled:cursor-not-allowed ${
                canTapTarget ? "border-dashed !border-gold/70" : ""
              }`}
              style={pairColor ? { boxShadow: `inset 0 0 0 2px ${pairColor}, inset 0 4px 10px rgba(0,0,0,0.5)` } : undefined}
            >
              <span className="text-sm font-bold text-ink">{right.text}</span>
              {pairColor && leftIdx !== undefined ? (
                <span
                  className="dq-stamp grid h-8 w-8 shrink-0 place-items-center rounded-lg font-display font-bold text-night-950"
                  style={{ background: pairColor, "--rot": "0deg" } as React.CSSProperties}
                >
                  {leftIdx + 1}
                </span>
              ) : canTapTarget ? (
                <span className="shrink-0 text-xs font-extrabold text-gold">Tap</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {localError ? (
        <Notice tone="danger" role="alert">
          {localError}
        </Notice>
      ) : null}

      {cooldownSec > 0 ? <CooldownBar seconds={cooldownSec} totalSeconds={5} label="Not quite! Try again in" /> : null}

      {isSolved ? (
        <SolvedBanner text="All matched!" />
      ) : (
        <button type="submit" disabled={!canSubmit} className="btn3d btn3d-gold w-full text-lg">
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
          {submitting ? "Checking…" : allPaired ? "Check my matches" : `Match ${totalLeft - pairedCount} more`}
        </button>
      )}
    </form>
  );
}
