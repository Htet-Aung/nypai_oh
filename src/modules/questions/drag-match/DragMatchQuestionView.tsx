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
        <p className="text-base font-semibold leading-snug text-[#1c1514]">
          {publicConfig.prompt}
        </p>
        <p className="text-xs text-[#6f615b]">
          Tap an item in Step 1, then tap its match in Step 2 (or drag &amp; drop). Tap a paired chip to clear.
        </p>
      </div>

      {/* Left items */}
      <div className="space-y-2">
        <div className="font-passport-mono flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#8c6b32]">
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
                    ? "border-[#6b1426] bg-[#fdf2f4]"
                    : matchedRight
                      ? "border-[#86c9a0] bg-[#f4fbf6]"
                      : "border-[#e5dac7] bg-white"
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
                      className={`font-passport-mono flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                        isSelected
                          ? "bg-[#6b1426] text-[#f2cf78]"
                          : matchedRight
                            ? "bg-[#166534] text-white"
                            : "bg-[#f3ece0] text-[#4a3e3a]"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-[#1c1514]">
                      {left.text}
                    </span>
                  </button>

                  {matchedRight ? (
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => clearPair(left.id)}
                      title="Clear pair"
                      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#86c9a0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#fff5f6] hover:text-[#8a1c30] disabled:opacity-60"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span className="max-w-[110px] truncate">
                        {matchedRight.text}
                      </span>
                    </button>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-[#8c7b72]">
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
        <div className="font-passport-mono text-[11px] font-bold uppercase tracking-wider text-[#8c6b32]">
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
                    ? "border-[#6b1426]/60 bg-[#fdf2f4]/60 hover:border-[#6b1426] hover:bg-[#fdf2f4]"
                    : pairedNum
                      ? "border-[#86c9a0] bg-[#f4fbf6]"
                      : "border-[#e5dac7] bg-white"
                } disabled:cursor-not-allowed disabled:opacity-70`}
              >
                <span className="text-sm font-medium text-[#1c1514]">
                  {right.text}
                </span>
                {pairedNum ? (
                  <span className="font-passport-mono flex shrink-0 items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-xs font-bold text-[#166534] tabular-nums">
                    <Link2 className="h-3 w-3" />#{pairedNum}
                  </span>
                ) : canTapTarget ? (
                  <span className="shrink-0 text-xs font-semibold text-[#6b1426]">
                    Pair here
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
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
          <span>Cooldown active: try again in {cooldownSec}s</span>
        </div>
      ) : null}

      {isSolved ? (
        <div className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#b7dfc5] bg-[#f4fbf6] px-4 py-3 text-sm font-semibold text-[#166534]">
          <CheckCircle2 className="h-5 w-5" />
          <span>All Pairs Matched!</span>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!canSubmit}
          className="passport-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? "Checking..." : "Submit Matches"}</span>
        </button>
      )}
    </form>
  );
}
