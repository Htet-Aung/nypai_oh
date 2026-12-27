"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createFlipAngle, FlipAngleContext } from "@/components/player/flip-angle";
import type { QuestNotice, QuestNotices } from "@/components/player/use-quest-notices";
import { NoticeIcon } from "@/components/quest/NoticeIcon";
import { QuestLink } from "@/components/quest/QuestNav";

/** Lets the page settle, so the player sees the card turn. */
const FLIP_AFTER_MS = 700;
const STAYS_MS = 5000;
/** How far a swipe has to go to turn the card. */
const SWIPE_PX = 32;
/** The card rolls under the finger for as long as it is held: about half a turn for each card height. */
const DEG_PER_PX = 1.7;
/** A flick carries on for about this long after letting go, but never more than half a turn. */
const FLICK_MS = 140;
/** Holding still for this long before letting go isn't a flick. */
const FLICK_ENDS_MS = 80;
const TURN_MS = 760;
const SETTLE_MS = 320;
/** The far side can take the keyboard once it has turned into view. */
const FOCUS_AFTER_MS = 300;

function NoticeSlide({ notice }: { notice: QuestNotice }) {
  return (
    <li className="flex h-full w-full shrink-0 snap-start snap-always items-center gap-3 px-4">
      <NoticeIcon kind={notice.kind} size={52} className={`shrink-0 ${notice.isOver ? "opacity-50" : ""}`} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[17px] font-semibold leading-tight text-ink">{notice.title}</p>
        <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-ink-soft">{notice.body}</p>
      </div>
      {notice.kind === "party" && !notice.isOver ? (
        <QuestLink href="/play/party" kind="flip" className="btn3d btn3d-gold btn3d-sm shrink-0 !px-4">
          Join
        </QuestLink>
      ) : null}
    </li>
  );
}

/**
 * The prize card with the player's messages on its back. A swipe up or down turns it either way. It
 * also turns over by itself for a new message, and back after a few seconds. Messages never take
 * space away from the map.
 */
export function NoticeFlipCard({
  notices: { notices, markShown, markRead, dropErrors },
  isHeld,
  isDemo,
  front,
}: {
  notices: QuestNotices;
  /** Keeps the front showing while something else is using it. */
  isHeld: boolean;
  /** Shows the back for as long as the tour explains it. */
  isDemo: boolean;
  /** The cup and the bar. They turn themselves, following the angle of the card. */
  front: ReactNode;
}) {
  /** Keeps growing or shrinking, so the card can roll either way. Odd half turns show the back. */
  const [halfTurns, setHalfTurns] = useState(0);
  /** The message the card turned over for by itself, until the player touches it. */
  const [autoId, setAutoId] = useState<string | null>(null);
  /** Every touch starts the wait again. */
  const [touches, setTouches] = useState(0);
  const listRef = useRef<HTMLUListElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const frontRef = useRef<HTMLButtonElement | null>(null);
  const backRef = useRef<HTMLDivElement | null>(null);
  const swipeRef = useRef<{ x: number; y: number; scrollLeft: number; axis: "x" | "y" | null; lastY: number; lastAt: number; speed: number } | null>(null);
  const hasDraggedRef = useRef(false);
  /** Held by the player: nothing else may turn it meanwhile. */
  const [isRolling, setIsRolling] = useState(false);

  const [shownIndex, setShownIndex] = useState(0);
  const [angle] = useState(createFlipAngle);
  const frameRef = useRef(0);

  const isBack = halfTurns % 2 !== 0;
  const newId = notices.find((n) => !n.wasShown)?.id;
  const autoNotice = notices.find((n) => n.id === autoId);
  const unreadCount = notices.filter((n) => !n.isRead && !n.isOver).length;

  /** Turns the card and the cup in the same frame, through each of the stops. */
  const turnThrough = useCallback(
    (stops: number[], msEach: number) => {
      window.cancelAnimationFrame(frameRef.current);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        angle.set(stops[stops.length - 1]);
        return;
      }
      const path = [angle.value, ...stops];
      let start: number | null = null;
      const step = (now: number) => {
        start ??= now;
        const progress = Math.min(stops.length, (now - start) / msEach);
        const leg = Math.min(stops.length - 1, Math.floor(progress));
        const back = progress - leg - 1;
        // Quick at first, then slightly too far and back
        const eased = 1 + 1.8 * back ** 3 + 0.8 * back ** 2;
        angle.set(path[leg] + (path[leg + 1] - path[leg]) * eased);
        if (progress < stops.length) frameRef.current = window.requestAnimationFrame(step);
      };
      frameRef.current = window.requestAnimationFrame(step);
    },
    [angle]
  );

  useLayoutEffect(
    () =>
      angle.subscribe((degrees) => {
        if (innerRef.current) innerRef.current.style.transform = `rotateX(${degrees}deg)`;
      }),
    [angle]
  );
  useEffect(() => {
    if (angle.value !== halfTurns * 180) turnThrough([halfTurns * 180], TURN_MS);
    return () => window.cancelAnimationFrame(frameRef.current);
  }, [angle, halfTurns, turnThrough]);

  /** Half turns to make: more than 0 rolls the card up, less rolls it down. */
  const turnToFront = useCallback(
    (by = 1) => {
      if (backRef.current?.contains(document.activeElement)) {
        window.setTimeout(() => frontRef.current?.focus({ preventScroll: true }), FOCUS_AFTER_MS);
      }
      setHalfTurns((n) => (n % 2 !== 0 ? n + by : n));
      setAutoId(null);
      dropErrors();
    },
    [dropErrors]
  );

  useEffect(() => {
    if (isHeld) turnToFront();
  }, [isHeld, turnToFront]);

  useEffect(() => {
    if (isDemo) setHalfTurns((n) => (n % 2 !== 0 ? n : n + 1));
    else turnToFront();
  }, [isDemo, turnToFront]);

  useEffect(() => {
    if (isHeld || isRolling || !newId) return;
    const timer = window.setTimeout(() => {
      setAutoId(newId);
      setHalfTurns((n) => (n % 2 !== 0 ? n : n + 1));
      setTouches((n) => n + 1);
      markShown();
      listRef.current?.scrollTo({ left: 0, behavior: isBack ? "smooth" : "instant" });
    }, FLIP_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [isHeld, isRolling, newId, isBack, markShown]);

  // A message can be over before its time is up, such as when the signal is back.
  const isAutoGone = autoId !== null && !autoNotice;
  useEffect(() => {
    if (!isBack || isDemo || isRolling) return;
    const timer = window.setTimeout(() => turnToFront(), isAutoGone ? 0 : STAYS_MS);
    return () => window.clearTimeout(timer);
  }, [isBack, isDemo, isRolling, isAutoGone, touches, turnToFront]);

  const turnToBack = (by: number) => {
    listRef.current?.scrollTo({ left: 0, behavior: "instant" });
    setAutoId(null);
    setHalfTurns((n) => (n % 2 !== 0 ? n : n + by));
    markRead();
    if (document.activeElement === frontRef.current) {
      window.setTimeout(() => backRef.current?.focus({ preventScroll: true }), FOCUS_AFTER_MS);
    }
  };
  const keepReading = () => {
    setAutoId(null);
    setTouches((n) => n + 1);
    markRead();
  };

  /** A tap rocks the card, to show that it turns. */
  const nudge = () => turnThrough([halfTurns * 180 + 30, halfTurns * 180], SETTLE_MS);
  /**
   * Up or down rolls the card, and keeps rolling it wherever the finger goes until it lets go. Sideways goes through the messages, which phones already do by themselves.
   */
  const startSwipe = (event: PointerEvent) => {
    swipeRef.current = { x: event.clientX, y: event.clientY, scrollLeft: listRef.current?.scrollLeft ?? 0, axis: null, lastY: event.clientY, lastAt: event.timeStamp, speed: 0 };
    hasDraggedRef.current = false;
    if (isBack) keepReading();
  };
  const moveSwipe = (event: PointerEvent) => {
    const swipe = swipeRef.current;
    if (!swipe) return;
    const left = swipe.x - event.clientX;
    const up = swipe.y - event.clientY;
    const list = listRef.current;
    if (!swipe.axis) {
      if (Math.max(Math.abs(left), Math.abs(up)) < 8) return;
      swipe.axis = Math.abs(left) > Math.abs(up) ? "x" : "y";
      hasDraggedRef.current = true;
      if (swipe.axis === "y" || event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
      if (swipe.axis === "y") {
        window.cancelAnimationFrame(frameRef.current);
        setIsRolling(true);
        // Picks the card up as it is, even halfway through a turn, without a jump
        swipe.y = event.clientY + angle.value / DEG_PER_PX;
        if (!isBack) list?.scrollTo({ left: 0, behavior: "instant" });
      }
    }
    if (swipe.axis === "y") {
      const ms = Math.max(1, event.timeStamp - swipe.lastAt);
      swipe.speed += ((swipe.lastY - event.clientY) / ms - swipe.speed) * 0.5;
      swipe.lastY = event.clientY;
      swipe.lastAt = event.timeStamp;
      angle.set((swipe.y - event.clientY) * DEG_PER_PX);
    } else if (isBack && list && event.pointerType === "mouse") {
      list.style.scrollSnapType = "none";
      list.scrollLeft = swipe.scrollLeft + left;
    }
  };
  const endSwipe = (event: PointerEvent) => {
    const swipe = swipeRef.current;
    if (!swipe) return;
    swipeRef.current = null;
    const left = swipe.x - event.clientX;
    const isDone = event.type === "pointerup";
    if (!swipe.axis) {
      if (isDone && !isBack) nudge();
      return;
    }
    if (swipe.axis === "x") {
      const list = listRef.current;
      if (!isBack || !list || event.pointerType !== "mouse") return;
      const from = Math.round(swipe.scrollLeft / list.clientWidth);
      const to = isDone && Math.abs(left) >= SWIPE_PX ? from + Math.sign(left) : from;
      list.scrollTo({ left: to * list.clientWidth, behavior: "smooth" });
      // Snapping again right away would skip the slide.
      window.setTimeout(() => (list.style.scrollSnapType = ""), SETTLE_MS * 2);
      return;
    }
    setIsRolling(false);
    const isFlick = isDone && event.timeStamp - swipe.lastAt < FLICK_ENDS_MS;
    const thrown = isFlick ? Math.max(-90, Math.min(90, swipe.speed * DEG_PER_PX * FLICK_MS)) : 0;
    let by = Math.round((angle.value + thrown) / 180) - halfTurns;
    // A short swipe is enough for one turn.
    const pulled = angle.value - halfTurns * 180;
    if (by === 0 && isDone && Math.abs(pulled) >= SWIPE_PX * DEG_PER_PX) by = Math.sign(pulled);
    if (by === 0) turnThrough([halfTurns * 180], SETTLE_MS);
    else if (by % 2 === 0) setHalfTurns(halfTurns + by);
    else if (isBack) turnToFront(by);
    else turnToBack(by);
  };

  return (
    <div
      className="dq-flip relative touch-pan-x select-none"
      onPointerDown={startSwipe}
      onPointerMove={moveSwipe}
      onPointerUp={endSwipe}
      onPointerCancel={endSwipe}
      onDragStart={(event) => event.preventDefault()}
    >
      {/* Room to swipe around the card: up to the header, and down to the middle of the heading below */}
      <div aria-hidden="true" className="absolute -inset-x-4 -bottom-9 -top-3 touch-pan-x" />
      <p role="status" className="sr-only">
        {isBack && autoNotice ? `${autoNotice.title} ${autoNotice.body}` : ""}
      </p>
      <FlipAngleContext.Provider value={angle}>{front}</FlipAngleContext.Provider>
      <div
        ref={innerRef}
        className={`dq-flip-inner absolute inset-0 ${isBack ? "dq-flip-turned" : ""}`}
      >
        <div className="dq-flip-front h-full touch-pan-x select-none" inert={isBack}>
          {unreadCount > 0 ? (
            <span aria-hidden="true" className="dq-flip-label absolute bottom-0 right-1 flex items-center gap-1 text-ink-soft">
              <NoticeIcon kind="bell" size={18} />
              <span data-unread className="font-display text-sm font-bold leading-none text-gold">{unreadCount}</span>
            </span>
          ) : null}
          <button
            ref={frontRef}
            type="button"
            // For the keyboard and screen readers, where swiping the card isn't possible.
            onClick={(event) => {
              if (event.detail === 0) turnToBack(1);
            }}
            aria-label={unreadCount > 0 ? `Show messages, ${unreadCount} new` : "Show messages"}
            className="absolute inset-0 cursor-grab rounded-[24px]"
            style={{ transform: "translateZ(10px)" }}
          />
        </div>

        <div
          ref={backRef}
          tabIndex={-1}
          inert={!isBack}
          onClickCapture={(event) => {
            // A swipe that started on Join isn't a tap on it.
            if (hasDraggedRef.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" || event.key === "ArrowUp") turnToFront(1);
            else if (event.key === "ArrowDown") turnToFront(-1);
            else {
              keepReading();
              return;
            }
            event.preventDefault();
          }}
          className="dq-flip-back touch-pan-x select-none !outline-none"
        >
          <div className="relative h-full overflow-hidden rounded-[24px] border border-white/15 bg-[#0b1330] shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)]">
            {notices.length > 0 ? (
              <ul
                ref={listRef}
                tabIndex={notices.length > 1 ? 0 : undefined}
                aria-label="Messages, newest first"
                onScroll={(event) => setShownIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
                className="flex h-full touch-pan-x snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {notices.map((notice) => (
                  <NoticeSlide key={notice.id} notice={notice} />
                ))}
              </ul>
            ) : (
              <p className="grid h-full place-items-center font-display text-[17px] font-semibold text-ink-soft">No messages yet</p>
            )}
            {notices.length > 1 ? (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                {notices.map((notice, i) => (
                  <span key={notice.id} className={`h-1.5 rounded-full transition-[width] duration-200 ${i === shownIndex ? "w-4 bg-gold" : "w-1.5 bg-white/25"}`} />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
