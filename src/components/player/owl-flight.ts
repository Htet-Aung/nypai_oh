import { loadFlight, loadGuide } from "@/components/player/crew/guide";
import type { Point } from "@/components/player/forest-trail";

/* How the owl gets around, on the map and in the list: it takes off, flies along the path, and lands. */

const SHORTEST_MS = 1250;
const LONGEST_MS = 5200;
const MS_PER_PX = 2.1;
/** The part of the trip that it needs to get going, and to slow down */
const RAMP = 0.24;
/** It joins the path over this distance, and leaves it again. */
const JOINS_PX = 130;
const STEP_PX = 8;
/** It looks at the path this far around it to know which way to face, so it goes smoothly through a bend. */
const LOOKS_PX = 34;

/** The page runs smoothly after this many frames in a row that didn't take longer than this. */
const CALM = { frames: 10, ms: 45 };
const CALM_LATEST_MS = 6000;

/**
 * Holds a trip back until the owl's frames are here and the page runs smoothly. The first visit keeps a phone busy for a
 * while, and the owl would move without flapping. Returns a way to call that off.
 */
export function holdUntilCalm(trip: (Animation | null)[]): () => void {
  trip.forEach((animation) => animation?.pause());
  let frame = 0;
  let isLoaded = false;
  void Promise.allSettled([loadGuide(), loadFlight()]).then(() => (isLoaded = true));
  const from = performance.now();
  let last = from;
  let calm = 0;
  const look = (now: number) => {
    calm = now - last <= CALM.ms ? calm + 1 : 0;
    last = now;
    if ((isLoaded && calm >= CALM.frames) || now - from > CALM_LATEST_MS) {
      for (const animation of trip) if (animation?.playState === "paused") animation.play();
    } else frame = window.requestAnimationFrame(look);
  };
  frame = window.requestAnimationFrame(look);
  return () => window.cancelAnimationFrame(frame);
}

/** How much of the way is behind it after a part of the time */
export function flownAt(time: number): number {
  const t = Math.min(1, Math.max(0, time));
  const top = 1 / (1 - RAMP);
  if (t < RAMP) return (top * t * t) / (2 * RAMP);
  if (t > 1 - RAMP) return 1 - (top * (1 - t) ** 2) / (2 * RAMP);
  return top * (t - RAMP / 2);
}

export interface Flight {
  duration: number;
  /** Where it is above the ground after a part of the time */
  spotAt: (time: number) => Point;
  /** Which way it flies: 0 is towards the player, and a quarter turn (in radians) is to the right. It never jumps. */
  facingAt: (time: number) => number;
}

interface Way {
  /** The path, by distance */
  pointAt: (distance: number) => Point;
  /** Where on the path the trip begins and ends */
  start: number;
  end: number;
  /** Its size next to the owl on the map */
  scale?: number;
  longest?: number;
}

const smooth = (k: number) => {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
};

/** Plans the way from one spot to another along a path. The spots may be beside it. */
export function planFlight(from: Point, to: Point, { pointAt, start, end, scale = 1, longest = LONGEST_MS }: Way): Flight {
  const steps = Math.max(2, Math.ceil(Math.abs(end - start) / (STEP_PX * scale)));
  const [first, last] = [pointAt(start), pointAt(end)];
  const joins = Math.max(1, Math.min(JOINS_PX * scale, Math.abs(end - start) / 2));
  const points = Array.from({ length: steps + 1 }, (_, i): Point => {
    const gone = (i / steps) * Math.abs(end - start);
    const { x, y } = pointAt(start + (i / steps) * (end - start));
    const [leaves, arrives] = [1 - smooth(gone / joins), smooth(1 - (Math.abs(end - start) - gone) / joins)];
    return { x: x + (from.x - first.x) * leaves + (to.x - last.x) * arrives, y: y + (from.y - first.y) * leaves + (to.y - last.y) * arrives };
  });
  const distances = [0];
  for (let i = 1; i <= steps; i++) distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const length = distances[steps];
  const spot = (distance: number): Point => {
    const at = Math.min(length, Math.max(0, distance));
    let i = 1;
    while (i < steps && distances[i] < at) i++;
    const k = (at - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * k, y: points[i - 1].y + (points[i].y - points[i - 1].y) * k };
  };
  // Worked out ahead of time, one after another, so it always turns the short way.
  const facings: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const at = (i / steps) * length;
    const [a, b] = [spot(at - LOOKS_PX * scale), spot(at + LOOKS_PX * scale)];
    // The ground is seen at an angle, so ways up and down look shorter than they are.
    const facing = Math.atan2(b.x - a.x, (b.y - a.y) * 1.25);
    const before = facings[i - 1] ?? 0;
    facings.push(before + Math.atan2(Math.sin(facing - before), Math.cos(facing - before)));
  }
  return {
    duration: Math.min(longest, Math.max(SHORTEST_MS, 600 + (length * MS_PER_PX) / scale)),
    spotAt: (time) => spot(flownAt(time) * length),
    facingAt: (time) => {
      const at = flownAt(time) * steps;
      const i = Math.min(steps - 1, Math.floor(at));
      return facings[i] + (facings[i + 1] - facings[i]) * (at - i);
    },
  };
}
