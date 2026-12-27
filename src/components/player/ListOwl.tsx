"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Point } from "@/components/player/forest-trail";
import { getListPathX, LIST_TOP } from "@/components/player/ListGround";
import { hop, leaveFootprints } from "@/components/player/owl-walk";
import { ClayIcon } from "@/components/quest/ClayIcons";

/* The owl in the list of camps. It walks down the path to the next stop, like on the map. */

const SIZE = 34;
/** Where it stands next to a camp, in the row */
const STAND: Point = { x: 31, y: 67 };
/** The cabin stands lower in its row than a camp. */
const CABIN_DROP = 31;
/** Pixels in a millisecond */
const SPEED = 0.13;
const LONGEST_MS = 3800;
const START_MS = 700;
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
  const printsRef = useRef<HTMLDivElement | null>(null);
  // Nobody sees it walk while the map is open.
  const [firstRow] = useState(isShown ? startRow : homeRow);
  const rowRef = useRef(firstRow);

  // Opens the list where the owl is.
  useLayoutEffect(() => {
    const box = owlRef.current?.closest(".dq-forest-box");
    if (box) box.scrollTop = Math.max(0, (firstRow - 1) * rowHeight);
  }, [firstRow, rowHeight]);

  useLayoutEffect(() => {
    const [owl, bob, prints] = [owlRef.current, bobRef.current, printsRef.current];
    // The window that scrolls, and the forest in it
    const [box, world] = [owl?.closest<HTMLElement>(".dq-forest-box"), owl?.closest<HTMLElement>(".dq-forest")];
    if (!box || !world || !owl || !bob || !prints) return;

    /** It keeps beside the camps, and takes the path between them. */
    const spotAt = (row: number): Point => {
      const beside = (1 + Math.cos(row * 2 * Math.PI)) / 2;
      const pathX = getListPathX(row);
      return {
        x: pathX + (STAND.x - pathX) * beside,
        y: LIST_TOP + row * rowHeight + STAND.y + CABIN_DROP * Math.max(0, row - campCount + 1),
      };
    };
    const place = (row: number) => {
      const { x, y } = spotAt(row);
      return `translate3d(${(x - SIZE / 2).toFixed(2)}px, ${(y - SIZE / 2).toFixed(2)}px, 0)`;
    };
    const isStill = !isShown || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isStill) rowRef.current = homeRow;
    owl.style.transform = place(rowRef.current);
    const from = rowRef.current;
    if (isWaiting || from === homeRow) return;

    // How far it has come at each part of the way, so that it keeps an even pace around the bends
    const parts = Math.ceil(Math.abs(homeRow - from) * 40);
    const spots = Array.from({ length: parts + 1 }, (_, i) => spotAt(from + ((homeRow - from) * i) / parts));
    const walked = [0];
    for (let i = 1; i <= parts; i++) walked.push(walked[i - 1] + Math.hypot(spots[i].x - spots[i - 1].x, spots[i].y - spots[i - 1].y));
    const total = walked[parts];
    const rowAfter = (gone: number) => {
      const i = Math.max(1, walked.findIndex((w) => w >= gone - 0.001));
      return from + ((homeRow - from) * (i - 1 + (gone - walked[i - 1]) / (walked[i] - walked[i - 1]))) / parts;
    };
    // Sets off and stops gently
    const rowAt = (t: number) => rowAfter((total * (1 - Math.cos(Math.PI * t))) / 2);
    const timeAt = (gone: number) => Math.acos(1 - (2 * gone) / total) / Math.PI;

    const duration = Math.min(LONGEST_MS, total / SPEED);
    const timing = { delay: START_MS, duration };
    const times = Array.from({ length: Math.ceil(duration / 40) + 1 }, (_, i, all = Math.ceil(duration / 40)) => i / all);
    const walk = owl.animate(times.map((t) => ({ transform: place(rowAt(t)) })), { ...timing, fill: "backwards" });
    owl.style.transform = place(homeRow);
    const hopping = hop(bob, { ...timing, height: 5 });
    const callOffPrints = leaveFootprints(prints, {
      total,
      spotAt: (gone) => {
        const { x, y } = spotAt(rowAfter(Math.min(total, gone)));
        return { x, y: y + SIZE * 0.45 };
      },
      timeAt,
      ...timing,
      scale: 0.6,
    });

    // The forest slides along under the window, and then hands over to normal scrolling.
    const start = box.scrollTop;
    const scrollAt = (t: number) => {
      const target = Math.min(box.scrollHeight - box.clientHeight, Math.max(0, spotAt(rowAt(t)).y - box.clientHeight * IN_VIEW));
      const blend = (1 - Math.cos(Math.PI * Math.min(1, t * 2))) / 2;
      return start + (target - start) * blend;
    };
    let camera: Animation | null = world.animate(times.map((t) => ({ transform: `translate3d(0, ${(start - scrollAt(t)).toFixed(2)}px, 0)` })), { ...timing, fill: "both" });
    const getProgress = () => Math.min(1, Math.max(0, (Number(walk.currentTime ?? 0) - START_MS) / duration));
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
      settle(t);
      box.removeEventListener("pointerdown", release);
      box.removeEventListener("wheel", release);
    };
    walk.onfinish = () => {
      rowRef.current = homeRow;
      end(1);
    };
    return () => {
      if (isOver) return;
      const t = getProgress();
      rowRef.current = rowAt(t);
      end(t);
      walk.cancel();
      hopping.cancel();
      callOffPrints();
      owl.style.transform = place(rowRef.current);
    };
  }, [rowHeight, campCount, homeRow, isShown, isWaiting]);

  return (
    <>
      <div ref={printsRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" />
      <div ref={owlRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[5] will-change-transform">
        <div ref={bobRef}>
          <ClayIcon name="owl" size={SIZE} />
        </div>
      </div>
    </>
  );
}
