import { FADE, wobble } from "@/components/player/DirtTrail";

/*
 * Ground at each stop, painted from the same earth as the trail so the two read as one surface.
 * The earth goes underneath the trail and the booth's own colour goes over it, fading out at the edge.
 * Both are drawn around the middle of the camp.
 */

/** A patch of ground with an uneven edge. */
export function patch(rx: number, ry: number, rough: number, seed: number): string {
  const points = Array.from({ length: 72 }, (_, i) => {
    const angle = (i / 72) * Math.PI * 2;
    // Walking round a circle of noise makes the start and end meet.
    const push = wobble(Math.cos(angle) * 90 + Math.sin(angle) * 140 + 300, seed) * rough;
    return `${(Math.cos(angle) * (rx + push)).toFixed(1)} ${(Math.sin(angle) * (ry + push * 0.45)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

/** Size of the bare earth at a camp; the trail keeps its grass and pebbles out of this area. */
export const CAMP_EARTH = { rx: 116, ry: 38 };

/** Bare earth thinning out into the grass. Goes underneath the trail. */
export function Earth({ rx, ry, seed = 4, isSolved = false }: { rx: number; ry: number; seed?: number; isSolved?: boolean }) {
  return (
    <g>
      {isSolved
        ? [30, 22, 15, 9].map((extra) => (
            <path key={extra} d={patch(rx + extra, ry + extra * 0.6, 7, seed)} fill="#3ee0a1" opacity="0.13" />
          ))
        : null}
      {FADE.map(([extra, color, opacity]) => (
        <path key={extra} d={patch(rx + extra * 1.6, ry + extra * 0.9, 7, seed)} fill={color} opacity={opacity} />
      ))}
      <path d={patch(rx, ry, 7, seed)} fill="#80603f" />
      <path d={patch(rx * 0.87, ry * 0.82, 7, seed + 2)} fill="#907049" opacity="0.4" />
      <path d={patch(rx * 0.74, ry * 0.66, 6, seed + 4)} fill="#a07a53" opacity="0.4" />
    </g>
  );
}

const TINT_LAYERS = [
  [100, 30, 0.12],
  [94, 27.5, 0.16],
  [88, 25, 0.22],
  [81, 22.5, 0.3],
  [73, 19.5, 0.4],
];

/** The booth's own ground colour, strongest in the middle. Goes over the trail. */
export function CampTint({ color, seed }: { color: string; seed: number }) {
  return (
    <g>
      {TINT_LAYERS.map(([rx, ry, opacity]) => (
        <path key={rx} d={patch(rx, ry, 6, seed)} fill={color} opacity={opacity} />
      ))}
    </g>
  );
}
