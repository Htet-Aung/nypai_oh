"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, Loader2, Send } from "lucide-react";
import { CooldownBar, SolvedBanner } from "@/components/quest/QuestionChrome";
import { Notice } from "@/components/quest/QuestUi";
import { useCooldownSeconds } from "@/components/ui/use-cooldown";
import { useEdgeAutoScroll } from "@/components/ui/use-edge-auto-scroll";
import type { DragOrderPublicConfig } from "./schema";
import type { QuestionClientModuleProps } from "@/types/question";

const RUNG_COLORS = ["#ffcf3f", "#ffb02e", "#ff9f43", "#ff7d6b", "#ff5d7d", "#d86bff", "#a493ff", "#5673ff"];

// Movement below this is a tap, not a drag.
const DRAG_THRESHOLD_PX = 6;

interface RowBox {
  id: string;
  top: number;
  height: number;
}

interface DragState {
  id: string;
  from: number;
  to: number;
  // Distance from one row's slot to the next for the dragged row (its height plus the gap).
  slot: number;
  boxes: RowBox[];
  startPageY: number;
  dy: number;
  active: boolean;
}

/** How far a resting row slides to open a gap for the dragged one. */
function shiftFor(index: number, { from, to, slot }: DragState): number {
  if (from < index && index <= to) return -slot;
  if (to <= index && index < from) return slot;
  return 0;
}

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

  const [drag, setDrag] = useState<DragState | null>(null);
  const [lastMovedId, setLastMovedId] = useState<string | null>(null);
  const pointerY = useRef(0);
  const listRef = useRef<HTMLOListElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [wrongPulse, setWrongPulse] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localCooldownUntil, setLocalCooldownUntil] = useState<number | null>(cooldownUntilMs);

  useEffect(() => {
    setLocalCooldownUntil(cooldownUntilMs);
  }, [cooldownUntilMs]);

  // FLIP animation: rows glide to their new slot instead of jumping. Positions are measured
  // inside the list, so scrolling the page between moves doesn't throw the rows around.
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const prevTops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nextTops = new Map<string, number>();
    rowRefs.current.forEach((el, id) => {
      const top = el.offsetTop;
      nextTops.set(id, top);
      const prev = prevTops.current.get(id);
      if (!reduce && prev !== undefined && Math.abs(prev - top) > 1) {
        el.animate([{ transform: `translateY(${prev - top}px)` }, { transform: "none" }], {
          duration: 240,
          easing: "ease-out",
        });
      }
    });
    prevTops.current = nextTops;
  }, [orderedIds]);

  const cooldownSec = useCooldownSeconds(localCooldownUntil);
  const isLocked = isSolved || isExpired || isPaused || isRedeemed;
  const canSubmit = !isLocked && !submitting && cooldownSec === 0;

  // Pausing or running out of time mid-drag drops the row back where it was.
  useEffect(() => {
    if (isLocked) setDrag(null);
  }, [isLocked]);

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
    setLastMovedId(orderedIds[fromIndex]);
    setOrderedIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const followPointer = (prev: DragState, pageY: number): DragState => {
    const own = prev.boxes[prev.from];
    const last = prev.boxes[prev.boxes.length - 1];
    const moved = pageY - prev.startPageY;
    const active = prev.active || Math.abs(moved) >= DRAG_THRESHOLD_PX;
    // The row stays inside the list, however far the finger goes.
    const dy = Math.min(
      Math.max(moved, prev.boxes[0].top - own.top),
      last.top + last.height - own.top - own.height
    );
    // A row gives way once the dragged row's leading edge passes its middle.
    const edge = own.top + dy + (dy > 0 ? own.height : 0);
    const to = prev.boxes.filter(
      (box, i) => i !== prev.from && box.top + box.height / 2 < edge
    ).length;
    return { ...prev, dy, active, to };
  };

  useEdgeAutoScroll(drag?.active ?? false, pointerY, listRef, (scrollY) =>
    setDrag((prev) => (prev ? followPointer(prev, pointerY.current + scrollY) : prev))
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLLIElement>, id: string, index: number) => {
    if (isLocked || submitting || drag || !e.isPrimary || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    const boxes = orderedIds.map((rowId) => {
      const el = rowRefs.current.get(rowId);
      return { id: rowId, top: el?.offsetTop ?? 0, height: el?.offsetHeight ?? 0 };
    });
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].top - boxes[0].height : 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerY.current = e.clientY;
    setDrag({
      id,
      from: index,
      to: index,
      slot: boxes[index].height + gap,
      boxes,
      startPageY: e.clientY + window.scrollY,
      dy: 0,
      active: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLLIElement>) => {
    if (!drag || !e.isPrimary) return;
    pointerY.current = e.clientY;
    setDrag(followPointer(drag, e.clientY + window.scrollY));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLLIElement>) => {
    if (!drag || !e.isPrimary) return;
    const end = followPointer(drag, e.clientY + window.scrollY);
    setDrag(null);
    if (!end.active) return;
    // Animate from where each row is on screen right now, not from its old slot.
    prevTops.current = new Map(
      end.boxes.map((box, i) => [box.id, box.top + (i === end.from ? end.dy : shiftFor(i, end))])
    );
    if (end.from === end.to) setOrderedIds((prev) => [...prev]);
    else moveItem(end.from, end.to);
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
          First at the top, last at the bottom. Drag a row, or use the arrows.
        </p>
      </div>

      <ol key={wrongPulse} ref={listRef} className={`relative space-y-2.5 ${wrongPulse > 0 ? "dq-shake" : ""}`}>
        {orderedIds.map((id, index) => {
          const item = itemById.get(id);
          if (!item) return null;
          const rung = isSolved ? "#3ee0a1" : RUNG_COLORS[Math.min(index, RUNG_COLORS.length - 1)];

          const dragging = drag?.active && drag.id === id;
          const shift = drag?.active && !dragging ? shiftFor(index, drag) : 0;
          const isLastMoved = lastMovedId === id && !isLocked;

          return (
            <li
              key={id}
              ref={(el) => {
                if (el) rowRefs.current.set(id, el);
                else rowRefs.current.delete(id);
              }}
              onPointerDown={(e) => handlePointerDown(e, id, index)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => setDrag(null)}
              onLostPointerCapture={() => setDrag(null)}
              onContextMenu={(e) => {
                if (!isLocked) e.preventDefault();
              }}
              className={`clay-tile relative flex select-none items-center gap-2.5 py-2 pl-2 pr-1.5 ${
                isLocked ? "" : dragging ? "z-20 touch-none cursor-grabbing" : "touch-none cursor-grab"
              } ${isSolved ? "glow-mint" : ""}`}
              style={{
                WebkitTouchCallout: "none",
                ...(dragging
                  ? {
                      transform: `translateY(${drag.dy}px) scale(1.02)`,
                      transition: "none",
                      boxShadow: "0 16px 32px rgba(0,0,0,0.55), 0 0 0 2px #ffcf3f",
                    }
                  : {
                      transform: shift ? `translateY(${shift}px)` : undefined,
                      transition: drag?.active ? "transform 160ms ease-out" : "none",
                      ...(isLastMoved ? { boxShadow: "0 0 0 2px #ffcf3f" } : {}),
                    }),
              }}
            >
              <span className="flex shrink-0 items-center gap-0.5">
                {!isLocked ? <GripVertical className="h-4 w-4 text-ink-muted" aria-hidden="true" /> : null}
                <span
                  className="grid h-10 w-10 place-items-center rounded-xl font-display text-lg font-bold text-night-950 shadow-[inset_0_-3px_0_rgba(0,0,0,0.25),inset_0_2px_0_rgba(255,255,255,0.55),0_4px_10px_-4px_rgba(0,0,0,0.6)]"
                  style={{ background: rung }}
                >
                  {(dragging ? drag.to : index + Math.sign(shift)) + 1}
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
