"use client";

import { useEffect, useRef, useState } from "react";
import { GripVertical, Loader2, Send, X } from "lucide-react";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import { useEdgeAutoScroll } from "@/components/ui/use-edge-auto-scroll";
import type { DragMatchPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

// Each left item owns a colour; its matched partner wears the same colour.
const PAIR_COLORS = ["#ffcf3f", "#4cc9ff", "#ff5d7d", "#3ee0a1", "#a493ff", "#ff9f43"];

interface CardTheme {
  fill: string;
  text: string;
  // Lighter tint for outlines, so dark fills still stand out on the navy cards.
  outline: string;
}

// NYP schools keep their own colours, keyed by left item id.
const SCHOOL_THEMES: Record<string, CardTheme> = {
  seg: { fill: "#bf4f0a", text: "#ffffff", outline: "#ff8a3d" },
  sbm: { fill: "#6b2fb3", text: "#ffffff", outline: "#b07cff" },
  sit: { fill: "#2a5bd0", text: "#ffffff", outline: "#7aa2ff" },
};

function getCardTheme(leftId: string, index: number): CardTheme {
  const color = PAIR_COLORS[index % PAIR_COLORS.length];
  return SCHOOL_THEMES[leftId] ?? { fill: color, text: "var(--color-night-950)", outline: color };
}

// Movement below this is a tap, not a drag.
const DRAG_THRESHOLD_PX = 6;

interface DragState {
  rightId: string;
  startX: number;
  startY: number;
  startScrollY: number;
  x: number;
  y: number;
  scrollY: number;
  active: boolean;
  // How far the card can move before it would leave the question area.
  limits: { left: number; right: number; top: number; bottom: number };
}

/** Card movement on the page, kept inside the question area however far the finger goes. */
function getDragOffset({ x, y, scrollY, startX, startY, startScrollY, limits }: DragState) {
  return {
    dx: Math.min(Math.max(x - startX, limits.left), limits.right),
    dy: Math.min(Math.max(y - startY + scrollY - startScrollY, limits.top), limits.bottom),
  };
}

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

  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [overLeftId, setOverLeftId] = useState<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLDivElement>());
  const pointerY = useRef(0);
  const areaRef = useRef<HTMLFormElement | null>(null);
  const suppressClick = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [wrongPulse, setWrongPulse] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;

  // Pausing or running out of time mid-drag drops the card back where it was.
  useEffect(() => {
    if (isLocked) {
      setDrag(null);
      setOverLeftId(null);
      setSelectedRightId(null);
    }
  }, [isLocked]);

  const isDragging = drag?.active ?? false;
  useEdgeAutoScroll(isDragging, pointerY, areaRef, (scrollY) =>
    setDrag((prev) => (prev && prev.scrollY !== scrollY ? { ...prev, scrollY } : prev))
  );

  const placeItem = (rightId: string, leftId: string) => {
    if (isLocked) return;
    setPairs((prev) => {
      const next = { ...prev };
      const fromLeftId = Object.keys(prev).find((id) => prev[id] === rightId);
      const displaced = prev[leftId];
      if (fromLeftId) delete next[fromLeftId];
      // Moving between two filled slots swaps them; otherwise the old item returns to the tray.
      if (fromLeftId && displaced) next[fromLeftId] = displaced;
      next[leftId] = rightId;
      return next;
    });
    setSelectedRightId(null);
  };

  const removeItem = (rightId: string) => {
    if (isLocked) return;
    setPairs((prev) => Object.fromEntries(Object.entries(prev).filter(([, id]) => id !== rightId)));
    setSelectedRightId(null);
  };

  /** The box under the dragged card, measured from the point where it is being held. */
  const findCardUnder = (state: DragState): string | null => {
    const { dx, dy } = getDragOffset(state);
    const x = state.startX + dx;
    const y = state.startY + dy - (state.scrollY - state.startScrollY);
    for (const [leftId, el] of cardRefs.current) {
      const rect = el.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return leftId;
    }
    return null;
  };

  const endDrag = () => {
    setDrag(null);
    setOverLeftId(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>, rightId: string) => {
    if (isLocked || drag || !e.isPrimary || e.button !== 0 || !areaRef.current) return;
    const area = areaRef.current.getBoundingClientRect();
    const card = e.currentTarget.getBoundingClientRect();
    suppressClick.current = false;
    pointerY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      rightId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollY: window.scrollY,
      x: e.clientX,
      y: e.clientY,
      scrollY: window.scrollY,
      active: false,
      limits: {
        left: area.left - card.left,
        right: area.right - card.right,
        top: area.top - card.top,
        bottom: area.bottom - card.bottom,
      },
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag || !e.isPrimary) return;
    const active = drag.active || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= DRAG_THRESHOLD_PX;
    if (!active) return;
    pointerY.current = e.clientY;
    suppressClick.current = true;
    setSelectedRightId(null);
    const next = { ...drag, x: e.clientX, y: e.clientY, scrollY: window.scrollY, active };
    setDrag(next);
    setOverLeftId(findCardUnder(next));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag || !e.isPrimary) return;
    if (drag.active) {
      const leftId = findCardUnder({ ...drag, x: e.clientX, y: e.clientY, scrollY: window.scrollY });
      if (leftId) placeItem(drag.rightId, leftId);
      else removeItem(drag.rightId);
    }
    endDrag();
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

  const placedRightIds = new Set(Object.values(pairs));
  const trayItems = publicConfig.rightItems.filter((item) => !placedRightIds.has(item.id));

  const renderItem = (right: { id: string; text: string }, slot?: { leftId: string; theme: CardTheme }) => {
    const dragging = drag?.active && drag.rightId === right.id ? getDragOffset(drag) : null;
    const isSelected = selectedRightId === right.id;
    return (
      <button
        key={right.id}
        type="button"
        disabled={isLocked}
        aria-pressed={isSelected}
        onPointerDown={(e) => handlePointerDown(e, right.id)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          // The browser fires a click after a drag; keyboard clicks (detail 0) always count.
          if (suppressClick.current && e.detail !== 0) {
            suppressClick.current = false;
            return;
          }
          if (slot && selectedRightId && !isSelected) placeItem(selectedRightId, slot.leftId);
          else setSelectedRightId(isSelected ? null : right.id);
        }}
        className={`flex min-h-12 w-full touch-none select-none items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-extrabold ${
          slot ? "" : "clay-tile text-ink"
        } ${isLocked ? "cursor-default" : dragging ? "relative z-50 cursor-grabbing" : "cursor-grab"}`}
        style={{
          WebkitTouchCallout: "none",
          ...(slot ? { background: slot.theme.fill, color: slot.theme.text } : {}),
          ...(isSelected ? { boxShadow: "0 0 0 3px #fff" } : {}),
          ...(dragging
            ? {
                transform: `translate(${dragging.dx}px, ${dragging.dy}px) rotate(-1.5deg)`,
                transition: "none",
                animation: "none",
                boxShadow: "0 16px 32px rgba(0,0,0,0.55)",
              }
            : {}),
        }}
      >
        {!isLocked ? <GripVertical className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" /> : null}
        <span className="min-w-0 flex-1">{right.text}</span>
      </button>
    );
  };

  return (
    <form ref={areaRef} onSubmit={handleSubmit} className="space-y-4">
      <div>
        <p className="font-display text-xl font-semibold leading-snug text-ink">{publicConfig.prompt}</p>
        <p className="mt-1 text-xs font-bold text-ink-muted">
          Drag each answer into its matching box. You can also tap an answer, then tap a box.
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
          const theme = getCardTheme(left.id, idx);
          const matchedRight = publicConfig.rightItems.find((r) => r.id === pairs[left.id]) ?? null;
          const isOver = isDragging && overLeftId === left.id;
          const holdsDragged = isDragging && matchedRight?.id === drag?.rightId;

          return (
            <div
              key={left.id}
              ref={(el) => {
                if (el) cardRefs.current.set(left.id, el);
                else cardRefs.current.delete(left.id);
              }}
              className={`clay-tile relative p-2 ${holdsDragged ? "z-40" : ""}`}
              style={isOver ? { boxShadow: `0 0 0 3px ${theme.outline}, 0 0 22px ${theme.outline}88` } : undefined}
            >
              <div className="flex min-h-12 items-center gap-3 px-1.5">
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-display text-lg font-bold shadow-[inset_0_-3px_0_rgba(0,0,0,0.25),inset_0_2px_0_rgba(255,255,255,0.5)]"
                  style={{ background: theme.fill, color: theme.text }}
                >
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-extrabold leading-snug text-ink">{left.text}</span>
              </div>

              <div className="mt-1.5">
                {matchedRight ? (
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">{renderItem(matchedRight, { leftId: left.id, theme })}</div>
                    {!isLocked ? (
                      <button
                        type="button"
                        onClick={() => removeItem(matchedRight.id)}
                        aria-label={`Undo match with ${matchedRight.text}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-soft"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isLocked || !selectedRightId}
                    onClick={() => {
                      if (selectedRightId) placeItem(selectedRightId, left.id);
                    }}
                    aria-label={`Answer box for ${left.text}`}
                    className="flex min-h-12 w-full items-center justify-center rounded-xl border-2 border-dashed text-xs font-extrabold text-ink-muted"
                    style={{
                      borderColor: isOver || selectedRightId ? theme.outline : "rgba(255,255,255,0.25)",
                      background: isOver ? `${theme.outline}33` : "rgba(0,0,0,0.2)",
                    }}
                  >
                    {selectedRightId ? "Tap to place here" : "Drop answer here"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {trayItems.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-3 px-1" aria-hidden="true">
            <span className="h-px flex-1 bg-white/15" />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">answers</span>
            <span className="h-px flex-1 bg-white/15" />
          </div>
          {trayItems.map((right) => renderItem(right))}
        </div>
      ) : null}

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
