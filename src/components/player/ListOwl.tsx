"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Point } from "@/components/player/forest-trail";
import { getListPathX, LIST_TOP } from "@/components/player/ListGround";
import { setTrip } from "@/components/player/crew/actors";
import { CrewAnimal } from "@/components/player/crew/CrewAnimal";
import { isOpening, onOpening } from "@/components/quest/camp-flight";
import { holdUntilCalm, planFlight } from "@/components/player/owl-flight";

/* The owl in the list of camps. It flies to the next stop, like on the map. */

const SIZE = 44;
/** Next to the owl on the map */
const SCALE = SIZE / 80;
/** Where it stands next to a camp, in the row */
const STAND: Point = { x: 31, y: 67 };
/** The cabin stands lower in its row than a camp. */
const CABIN_DROP = 31;
/** The same as on the map: the page has zoomed out, and there is time to tap the next camp. */
const START_MS = 1700;
/** Where the owl sits in the window while the list follows it */
const IN_VIEW = 0.42;

export function ListOwl({
  rowHeight,
  campCount,
  startRow,
  homeRow,
  isShown,
  isWaiting,
}: {
  rowHeight: number;
  campCount: number;
  /** The camp that the player just left, and where to go next. The cabin comes after the last camp. */
  startRow: number;
  homeRow: number;
  isShown: boolean;
  /** Something covers the list, so the owl stays put. */
  isWaiting: boolean;
}) {
  const owlRef = useRef<HTMLDivElement | null>(null);
  const bobRef = useRef<HTMLDivElement | null>(null);
  // Nobody sees it fly while the map is open.
  const [firstRow] = useState(isShown ? startRow : homeRow);
  const rowRef = useRef(firstRow);
  /** Where it was interrupted on its way */
  const spotRef = useRef<Point | null>(null);

  // Opens the list where the owl is.
  useLayoutEffect(() => {
    const box = owlRef.current?.closest(".dq-forest-box");
    if (box) box.scrollTop = Math.max(0, (firstRow - 1) * rowHeight);
  }, [firstRow, rowHeight]);

  useLayoutEffect(() => {
    const [owl, bob] = [owlRef.current, bobRef.current];
    // The window that scrolls, and the forest in it
    const [box, world] = [owl?.closest<HTMLElement>(".dq-forest-box"), owl?.closest<HTMLElement>(".dq-forest")];
    if (!box || !world || !owl || !bob || isOpening()) return;

    /** Where it stands beside a camp */
    const standAt = (row: number): Point => ({ x: STAND.x, y: LIST_TOP + row * rowHeight + STAND.y + CABIN_DROP * Math.max(0, row - campCount + 1) });
    const place = ({ x, y }: Point) => `translate3d(${(x - SIZE / 2).toFixed(2)}px, ${(y - SIZE / 2).toFixed(2)}px, 0)`;
    const isStill = !isShown || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isStill) {
      rowRef.current = homeRow;
      spotRef.current = null;
    }
    const from = spotRef.current ?? standAt(rowRef.current);
    const to = standAt(homeRow);
    owl.style.transform = place(from);
    if (isWaiting || Math.hypot(to.x - from.x, to.y - from.y) < 1) return;

    const flight = planFlight(from, to, { pointAt: (y) => ({ x: getListPathX(y, rowHeight), y }), start: from.y, end: to.y, scale: SCALE });
    const { duration, spotAt } = flight;
    const timing = { delay: START_MS, duration };
    const times = Array.from({ length: 121 }, (_, i) => i / 120);
    const move = owl.animate(times.map((t) => ({ transform: place(spotAt(t)) })), { ...timing, fill: "backwards" });
    owl.style.transform = place(to);
    const endTrip = setTrip(bob, { move, delay: START_MS, flight });

    // The forest slides along under the window, and then hands over to normal scrolling.
    const start = box.scrollTop;
    const scrollAt = (t: number) => {
      const target = Math.min(box.scrollHeight - box.clientHeight, Math.max(0, spotAt(t).y - box.clientHeight * IN_VIEW));
      const blend = (1 - Math.cos(Math.PI * Math.min(1, t * 2))) / 2;
      return start + (target - start) * blend;
    };
    let camera: Animation | null = world.animate(times.map((t) => ({ transform: `translate3d(0, ${(start - scrollAt(t)).toFixed(2)}px, 0)` })), { ...timing, fill: "both" });
    const stopHolding = holdUntilCalm([move, camera]);
    const getProgress = () => Math.min(1, Math.max(0, (Number(move.currentTime ?? 0) - START_MS) / duration));
    const settle = (t: number) => {
      if (!camera) return;
      const top = box.scrollTop - start + scrollAt(t);
      camera.cancel();
      camera = null;
      box.scrollTop = top;
    };
    /** A touch hands the list back to the player. */
    const release = () => settle(getProgress());
    box.addEventListener("pointerdown", release);
    box.addEventListener("wheel", release, { passive: true });
    let isOver = false;
    const end = (t: number) => {
      isOver = true;
      stopListening();
      settle(t);
      box.removeEventListener("pointerdown", release);
      box.removeEventListener("wheel", release);
    };
    move.onfinish = () => {
      endTrip();
      rowRef.current = homeRow;
      spotRef.current = null;
      end(1);
    };
    const stop = () => {
      stopHolding();
      const t = getProgress();
      spotRef.current = spotAt(t);
      end(t);
      move.cancel();
      endTrip();
      owl.style.transform = place(spotAt(t));
    };
    // It only sets off while the player is on the list, like on the map.
    const stopListening = onOpening(() => {
      if (!isOver && getProgress() === 0) stop();
    });
    return () => {
      // While a camp opens the list stays in view, so an owl that is in the air already flies on.
      if (!isOver && !isOpening()) stop();
    };
  }, [rowHeight, campCount, homeRow, isShown, isWaiting]);

  return (
    <div ref={owlRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[5] will-change-transform">
      <div ref={bobRef}>
        <CrewAnimal name="owl" size={SIZE} />
      </div>
    </div>
  );
}
