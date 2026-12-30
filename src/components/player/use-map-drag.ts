import { useEffect, type RefObject } from "react";
import type { Point } from "@/components/player/forest-trail";

/** A finger may wobble this much and still be a tap. */
const TAP_PX = 7;
/** How fast the map was going is measured over this last bit of a swipe. */
const SPEED_MS = 90;
/** Holding still this long before letting go means the map should stay there. */
const HELD_MS = 50;
/** After a swipe the map glides on, and loses most of its speed in this time. */
const GLIDE_MS = 380;
/** Pixels per millisecond */
const FASTEST = 4;
const SLOWEST = 0.02;
/** Browsers may round the scroll position. A bigger difference means that something else moved the map. */
const ROUNDING_PX = 1.5;

/**
 * Moves the map along with a finger or the mouse, in any direction. Left to the browser, a swipe that begins almost
 * straight gets locked to up and down or left and right. The box needs `touch-action: none` for this.
 * Two fingers are for zooming (see use-pinch-zoom.ts).
 */
export function useMapDrag(boxRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const pointers = new Map<number, Point>();
    /** Where the map should be, with the fractions that the browser may drop. Slow drags would get stuck without. */
    let position: Point = { x: 0, y: 0 };
    let start: Point = { x: 0, y: 0 };
    let isDragging = false;
    let isTap = true;
    let trail: (Point & { at: number })[] = [];
    let frame = 0;

    const isMovedElsewhere = () => Math.abs(box.scrollLeft - position.x) > ROUNDING_PX || Math.abs(box.scrollTop - position.y) > ROUNDING_PX;
    const readPosition = () => (position = { x: box.scrollLeft, y: box.scrollTop });
    const moveBy = (x: number, y: number) => {
      if (isMovedElsewhere()) readPosition();
      position = {
        x: Math.min(box.scrollWidth - box.clientWidth, Math.max(0, position.x - x)),
        y: Math.min(box.scrollHeight - box.clientHeight, Math.max(0, position.y - y)),
      };
      box.scrollLeft = position.x;
      box.scrollTop = position.y;
    };

    const stopGlide = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
    };
    const glide = (speed: Point) => {
      let last = performance.now();
      const step = (now: number) => {
        const passed = Math.max(0, now - last);
        last = now;
        const left = Math.exp(-passed / GLIDE_MS);
        const way = GLIDE_MS * (1 - left);
        if (isMovedElsewhere()) return stopGlide();
        moveBy(speed.x * way, speed.y * way);
        speed = { x: speed.x * left, y: speed.y * left };
        if (Math.hypot(speed.x, speed.y) < SLOWEST) stopGlide();
        else frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // The first finger down. Any that are left from before never told that they were lifted.
      if (e.isPrimary) pointers.clear();
      if (!pointers.size) {
        // Touching a gliding map only stops it.
        isTap = !frame;
        isDragging = false;
        start = { x: e.clientX, y: e.clientY };
      } else {
        isTap = false;
      }
      stopGlide();
      trail = [];
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const move = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const at = { x: e.clientX, y: e.clientY };
      if (pointers.size === 1 && !isDragging) {
        if (Math.hypot(at.x - start.x, at.y - start.y) < TAP_PX) return;
        isDragging = true;
        isTap = false;
        readPosition();
      } else if (pointers.size === 1) {
        moveBy(at.x - last.x, at.y - last.y);
        trail.push({ ...at, at: e.timeStamp });
        trail = trail.filter((spot) => e.timeStamp - spot.at <= SPEED_MS);
      } else {
        // Whichever finger stays down after a pinch goes on from where it is.
        isDragging = true;
      }
      pointers.set(e.pointerId, at);
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      const [first, last] = [trail[0], trail[trail.length - 1]];
      trail = [];
      if (pointers.size || !isDragging || e.type !== "pointerup" || e.pointerType === "mouse" || !first) return;
      const time = last.at - first.at;
      if (time < 8 || e.timeStamp - last.at > HELD_MS) return;
      const speed = { x: (last.x - first.x) / time, y: (last.y - first.y) / time };
      const cap = Math.min(1, FASTEST / Math.max(0.001, Math.hypot(speed.x, speed.y)));
      readPosition();
      glide({ x: speed.x * cap, y: speed.y * cap });
    };
    // Letting go after a drag shouldn't open the camp underneath. The keyboard still can (its clicks have no detail).
    const click = (e: MouseEvent) => {
      if (!isTap && e.detail > 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      isTap = true;
    };
    const dragStart = (e: Event) => e.preventDefault();

    box.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    box.addEventListener("wheel", stopGlide, { passive: true });
    box.addEventListener("click", click, true);
    box.addEventListener("dragstart", dragStart);
    return () => {
      stopGlide();
      box.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      box.removeEventListener("wheel", stopGlide);
      box.removeEventListener("click", click, true);
      box.removeEventListener("dragstart", dragStart);
    };
  }, [boxRef]);
}
