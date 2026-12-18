"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Link2, Send, Unlink } from "lucide-react";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import type { DragMatchPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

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
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(
    cooldownUntilMs
  );

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;

  const rightById = new Map(publicConfig.rightItems.map((r) => [r.id, r]));

  const assignPair = (leftId: string, rightId: string) => {
    if (isLocked) return;
    setPairs((prev) => {
      const next = { ...prev };
      // If another left item was already paired with this rightId, unpair it so pairs stay 1-to-1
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
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Reverse lookup: rightId -> leftIndex (1-based)
  const rightToLeftIndex = new Map<string, number>();
  publicConfig.leftItems.forEach((item, index) => {
    const rId = pairs[item.id];
    if (rId) rightToLeftIndex.set(rId, index + 1);
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <p className="text-base font-semibold leading-snug text-slate-950">
          {publicConfig.prompt}
        </p>
        <p className="text-xs text-slate-600">
          Tap an item in Step 1, then tap its match in Step 2 (or drag &amp; drop). Tap a paired chip to clear.
        </p>
      </div>

      {/* Left items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>1. Select Item</span>
          <span className="tabular-nums">
            {pairedCount} / {totalLeft} paired
          </span>
        </div>

        <div className="space-y-2">
          {publicConfig.leftItems.map((left, idx) => {
            const matchedRightId = pairs[left.id];
            const matchedRight = matchedRightId
              ? rightById.get(matchedRightId)
              : null;
            const isSelected = selectedLeftId === left.id;

            return (
              <div
                key={left.id}
                draggable={!isLocked}
                onDragStart={() => setDraggedLeftId(left.id)}
                onDragEnd={() => setDraggedLeftId(null)}
                className={`rounded-xl border-2 p-3 transition-colors ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-50"
                    : matchedRight
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      setSelectedLeftId((prev) =>
                        prev === left.id ? null : left.id
                      )
                    }
                    className="flex min-h-11 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                        isSelected
                          ? "bg-indigo-600 text-white"
                          : matchedRight
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-slate-950">
                      {left.text}
                    </span>
                  </button>

                  {matchedRight ? (
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => clearPair(left.id)}
                      title="Clear pair"
                      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-60"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span className="max-w-[110px] truncate">
                        {matchedRight.text}
                      </span>
                    </button>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-slate-400">
                      {isSelected ? "Tap match below" : "Unpaired"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right items */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          2. Match With
        </div>
        <div className="grid grid-cols-1 gap-2">
          {publicConfig.rightItems.map((right) => {
            const pairedNum = rightToLeftIndex.get(right.id);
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
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left transition-colors ${
                  canTapTarget
                    ? "border-indigo-400 bg-indigo-50/40 hover:border-indigo-600 hover:bg-indigo-50"
                    : pairedNum
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-slate-200 bg-white"
                } disabled:cursor-not-allowed disabled:opacity-70`}
              >
                <span className="text-sm font-medium text-slate-900">
                  {right.text}
                </span>
                {pairedNum ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900 tabular-nums">
                    <Link2 className="h-3 w-3" />#{pairedNum}
                  </span>
                ) : canTapTarget ? (
                  <span className="shrink-0 text-xs font-semibold text-indigo-700">
                    Pair here
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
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
          <span>Cooldown active: try again in {cooldownSec}s</span>
        </div>
      ) : null}

      {isSolved ? (
        <div className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5" />
          <span>All Pairs Matched!</span>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!canSubmit}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? "Checking..." : "Submit Matches"}</span>
        </button>
      )}
    </form>
  );
}
