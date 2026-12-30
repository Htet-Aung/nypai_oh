import { useEffect, useRef, type RefObject } from "react";
import type { Point } from "@/components/player/forest-trail";

interface PinchHandlers {
  getZoom: () => number;
  /** Zooms so that `anchor` (a spot on the map) sits at `at` (a spot in the window). */
  zoomTo: (zoom: number, anchor: Point, at: Point) => void;
  /** The spot on the map that is under this spot in the window. */
  toMap: (at: Point) => Point;
  onStart: () => void;
  onEnd: () => void;
}

const WHEEL_END_MS = 220;

/** Two fingers, a trackpad pinch, or Ctrl and the mouse wheel. One finger moves the map (see use-map-drag.ts). */
export function usePinchZoom(boxRef: RefObject<HTMLElement | null>, handlers: PinchHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const inBox = (x: number, y: number): Point => {
      const rect = box.getBoundingClientRect();
      return { x: x - rect.left, y: y - rect.top };
    };

    let pinch: { distance: number; zoom: number; anchor: Point } | null = null;
    const read = ({ touches: [a, b] }: TouchEvent) => ({
      distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      middle: inBox((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2),
    });
    const touchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      handlersRef.current.onStart();
      const { distance, middle } = read(e);
      pinch = { distance, zoom: handlersRef.current.getZoom(), anchor: handlersRef.current.toMap(middle) };
    };
    const touchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const { distance, middle } = read(e);
      handlersRef.current.zoomTo((pinch.zoom * distance) / pinch.distance, pinch.anchor, middle);
    };
    const touchEnd = (e: TouchEvent) => {
      if (!pinch || e.touches.length >= 2) return;
      pinch = null;
      handlersRef.current.onEnd();
    };

    let wheelTimer = 0;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (!wheelTimer) handlersRef.current.onStart();
      window.clearTimeout(wheelTimer);
      const at = inBox(e.clientX, e.clientY);
      // Mouse wheels report big steps and trackpads tiny ones, so cap each step.
      const step = Math.max(-24, Math.min(24, e.deltaY));
      const { getZoom, toMap, zoomTo } = handlersRef.current;
      zoomTo(getZoom() * Math.exp(-step * 0.01), toMap(at), at);
      wheelTimer = window.setTimeout(() => {
        wheelTimer = 0;
        handlersRef.current.onEnd();
      }, WHEEL_END_MS);
    };
    // Safari would otherwise zoom the whole page.
    const gesture = (e: Event) => e.preventDefault();

    box.addEventListener("touchstart", touchStart, { passive: true });
    box.addEventListener("touchmove", touchMove, { passive: false });
    box.addEventListener("touchend", touchEnd);
    box.addEventListener("touchcancel", touchEnd);
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("gesturestart", gesture);
    return () => {
      window.clearTimeout(wheelTimer);
      box.removeEventListener("touchstart", touchStart);
      box.removeEventListener("touchmove", touchMove);
      box.removeEventListener("touchend", touchEnd);
      box.removeEventListener("touchcancel", touchEnd);
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("gesturestart", gesture);
    };
  }, [boxRef]);
}
