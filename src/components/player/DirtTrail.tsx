import type { Trail } from "@/components/player/forest-trail";

/* A worn forest path: uneven edges that thin out into the grass, pebbles and ruts. */

/** Slow, repeatable wobble between about -1 and 1, so the path looks the same on every visit. */
export function wobble(distance: number, seed: number): number {
  return (
    Math.sin(distance / 37 + seed) * 0.45 +
    Math.sin(distance / 15 + seed * 2.3) * 0.25 +
    Math.sin(distance / 83 + seed * 0.7) * 0.4
  );
}

function makeRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

interface Spot {
  x: number;
  y: number;
  /** Unit vector across the path, pointing to its right-hand side. */
  nx: number;
  ny: number;
  distance: number;
  /** Extra half-width where the path opens out into a stop. */
  swell: number;
  /** Inside a stop's bare ground, where nothing grows. */
  isInStop: boolean;
}

const SWELL_PX = 24;
const SWELL_REACH_PX = 175;

function getSpots({ points, distances, stopDistances }: Trail): Spot[] {
  const stops = stopDistances.map((d) => points[Math.max(0, distances.findIndex((x) => x >= d - 0.01))]);
  return points.map((p, i) => {
    const before = points[Math.max(0, i - 2)];
    const after = points[Math.min(points.length - 1, i + 2)];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const nx = -(after.y - before.y) / length;
    const ny = (after.x - before.x) / length;
    // The middle drifts a little too, so the path never runs like a ruler.
    const drift = wobble(distances[i], 5) * 4;
    // The last stop has a yard of its own, so the path just runs into it.
    const nearest = Math.min(...stopDistances.slice(0, -1).map((d) => Math.abs(d - distances[i])));
    return {
      x: p.x + nx * drift,
      y: p.y + ny * drift,
      nx,
      ny,
      distance: distances[i],
      swell: SWELL_PX * Math.max(0, 1 - nearest / SWELL_REACH_PX) ** 2,
      isInStop: stops.some((s) => Math.hypot((p.x - s.x) / 122, (p.y - s.y) / 46) < 1),
    };
  });
}

const at = (s: Spot, across: number) => `${(s.x + s.nx * across).toFixed(1)} ${(s.y + s.ny * across).toFixed(1)}`;

/** Worn ground thinning out into the grass: extra width, colour and strength of each soft layer. */
export const FADE: Array<[extra: number, color: string, opacity: number]> = [
  [19, "#a9c878", 0.045],
  [16, "#a9c07a", 0.055],
  [13, "#a0ab68", 0.075],
  [10.5, "#8d8a52", 0.12],
  [8, "#84754a", 0.18],
  [5.5, "#7c6541", 0.3],
  [3, "#78603d", 0.5],
];

/** One layer of dirt, with a different ragged edge on each side. */
function ribbon(spots: Spot[], halfWidth: number, rough: number, seed: number): string {
  const left = spots.map((s) => at(s, -(halfWidth + s.swell + wobble(s.distance, seed) * rough)));
  const right = spots.map((s) => at(s, halfWidth + s.swell + wobble(s.distance, seed + 9) * rough)).reverse();
  return `M${left.join("L")}L${right.join("L")}Z`;
}

function line(spots: Spot[], across: number, seed: number): string {
  return `M${spots.map((s) => at(s, across + wobble(s.distance, seed) * 1.6)).join("L")}`;
}

function oval(x: number, y: number, rx: number, ry: number): string {
  return `M${(x - rx).toFixed(1)} ${y.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(rx * 2).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-rx * 2).toFixed(1)} 0`;
}

/** Shapes of one colour are joined into a single path, which keeps the drawing light. */
function scatter(spots: Spot[]) {
  const random = makeRandom(41);
  const out = { patches: "", crumbs: "", moss: "", pebbleShade: "", pebbles: "", grassDark: "", grassLight: "" };
  for (let i = 2; i < spots.length - 2; i++) {
    const s = spots[i];
    if (s.isInStop) continue;
    const side = random() < 0.5 ? -1 : 1;
    const place = (across: number) => ({ x: s.x + s.nx * across, y: s.y + s.ny * across });
    if (random() < 0.2) {
      const p = place((random() - 0.5) * 22);
      out.patches += oval(p.x, p.y, 5 + random() * 8, 2 + random() * 3);
    }
    if (random() < 0.5) {
      // Loose earth thrown out over the edge
      const p = place(side * (17 + s.swell + random() * 12));
      const r = 1 + random() * 3;
      out.crumbs += oval(p.x, p.y, r * 1.5, r);
    }
    if (random() < 0.2) {
      // Grass growing back over the edge
      const p = place(side * (16 + s.swell + random() * 5));
      out.moss += oval(p.x, p.y, 5 + random() * 6, 2.5 + random() * 2.5);
    }
    if (random() < 0.16) {
      const p = place((random() - 0.5) * 36);
      const r = 1.6 + random() * 2.2;
      out.pebbleShade += oval(p.x + 0.8, p.y + 1.2, r * 1.3, r);
      out.pebbles += oval(p.x, p.y, r * 1.2, r * 0.85);
    }
    for (const edge of [-1, 1]) {
      if (random() > 0.42) continue;
      const p = place(edge * (17 + s.swell + random() * 9));
      const h = 6 + random() * 7;
      const blades = `M${(p.x - 3).toFixed(1)} ${p.y.toFixed(1)}l-3-${(h * 0.7).toFixed(1)}M${p.x.toFixed(1)} ${p.y.toFixed(1)}l${(random() * 3 - 1.5).toFixed(1)}-${h.toFixed(1)}M${(p.x + 3).toFixed(1)} ${p.y.toFixed(1)}l3-${(h * 0.75).toFixed(1)}`;
      if (random() < 0.5) out.grassDark += blades;
      else out.grassLight += blades;
    }
  }
  return out;
}

/** The same two greens everywhere grass grows on the map. */
export const GRASS = { dark: "#2c6a4c", light: "#5fae78" };

export function DirtTrail({ trail }: { trail: Trail }) {
  const spots = getSpots(trail);
  const bits = scatter(spots);
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      {/* Trampled grass, then thinner and denser layers of earth */}
      {FADE.map(([extra, color, opacity]) => (
        <path key={extra} d={ribbon(spots, 17.5 + extra, 5 + extra * 0.2, 4)} fill={color} opacity={opacity} />
      ))}
      <path d={bits.crumbs} fill="#7d5f3e" opacity="0.8" />
      <path d={ribbon(spots, 17.5, 5, 4)} fill="#80603f" />
      <path d={ribbon(spots, 11, 5, 6)} fill="#a07a53" opacity="0.55" />
      <path d={bits.patches} fill="#c59d70" opacity="0.35" />
      <path d={line(spots, -7, 11)} stroke="#5c422a" strokeWidth="3" opacity="0.28" strokeDasharray="34 13 58 21" />
      <path d={line(spots, 7, 14)} stroke="#5c422a" strokeWidth="3" opacity="0.28" strokeDasharray="47 17 29 25" />
      <path d={bits.moss} fill="#3f7f58" opacity="0.75" />
      <path d={bits.pebbleShade} fill="#3a2a1c" opacity="0.45" />
      <path d={bits.pebbles} fill="#b3adb0" />
      <path d={bits.grassDark} stroke={GRASS.dark} strokeWidth="2.4" />
      <path d={bits.grassLight} stroke={GRASS.light} strokeWidth="2.2" />
    </g>
  );
}
