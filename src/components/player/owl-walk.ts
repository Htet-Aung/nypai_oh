import type { Point } from "@/components/player/forest-trail";

/* What the owl's walk looks like, on the map and in the list */

const PRINT_GAP_PX = 21;
const MAX_PRINTS = 70;
const PRINT_STAYS_MS = 6000;
const HOP_MS = 560;

/** The owl hops from foot to foot while it walks. */
export function hop(owl: HTMLElement, { delay, duration, height = 9 }: { delay: number; duration: number; height?: number }): Animation {
  return owl.animate(
    [
      { transform: "translateY(0) rotate(-5deg)" },
      { transform: `translateY(${-height}px) rotate(0deg)` },
      { transform: "translateY(0) rotate(5deg)" },
      { transform: `translateY(${-height}px) rotate(0deg)` },
      { transform: "translateY(0) rotate(-5deg)" },
    ],
    { delay, duration: HOP_MS, iterations: Math.max(1, Math.round(duration / HOP_MS)) }
  );
}

/**
 * Presses footprints into the path in step with a walk that is about to start: each one shows up as
 * the owl passes and fades a few seconds later. Returns a way to call off the ones not made yet.
 */
export function leaveFootprints(
  layer: HTMLElement,
  walk: {
    /** The length of the path, and where it is after a part of it */
    total: number;
    spotAt: (gone: number) => Point;
    /** When the owl has gone this far, from 0 to 1 */
    timeAt: (gone: number) => number;
    delay: number;
    duration: number;
    /** The size of the owl, next to the one on the map */
    scale?: number;
  }
): () => void {
  const { total, spotAt, timeAt, scale = 1 } = walk;
  const gap = Math.max(PRINT_GAP_PX * scale, total / MAX_PRINTS);
  const prints: Array<{ element: HTMLElement; animation: Animation; delay: number }> = [];
  let foot = 1;
  for (let gone = 30 * scale; gone < total - 30 * scale; gone += gap) {
    foot = -foot;
    const here = spotAt(gone);
    const ahead = spotAt(gone + 6 * scale);
    const angle = Math.atan2(ahead.y - here.y, ahead.x - here.x);
    const element = document.createElement("i");
    element.className = "dq-print";
    const x = here.x - Math.sin(angle) * 6 * scale * foot;
    const y = here.y + Math.cos(angle) * 6 * scale * foot;
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}rad) scale(${scale})`;
    layer.append(element);
    // The moment the owl reaches this spot
    const delay = walk.delay + timeAt(gone) * walk.duration;
    const animation = element.animate(
      [{ opacity: 0 }, { opacity: 0.7, offset: 0.02 }, { opacity: 0.7, offset: 0.65 }, { opacity: 0 }],
      { delay, duration: PRINT_STAYS_MS, fill: "both" }
    );
    animation.onfinish = () => element.remove();
    prints.push({ element, animation, delay });
  }
  return () => {
    for (const { element, animation, delay } of prints) {
      if (Number(animation.currentTime ?? 0) < delay) {
        animation.cancel();
        element.remove();
      }
    }
  };
}
