/** Geometry of the quest map's trail. Stop 0 is base camp, then one camp per booth, then the cabin. */

/**
 * "wide": camps spread over a map larger than the screen, dragged in any direction.
 * "trail": one zigzag path that only scrolls up and down.
 */
export const MAP_LAYOUT: "wide" | "trail" = "wide";

/**
 * Where each stop sits on the wide map, in walking order. The cabin takes the spot after the last camp.
 * Neighbours are at least 340 apart across or 450 apart down, so a phone shows one camp at a time,
 * and every stop has enough forest around it to be brought to the middle of the window.
 */
const WIDE_WIDTH = 1240;
const WIDE_EDGE_Y = 340;
const WIDE_SPOTS: Point[] = [
  { x: 240, y: 300 },
  { x: 620, y: 330 },
  { x: 990, y: 490 },
  { x: 630, y: 810 },
  { x: 260, y: 720 },
  { x: 250, y: 1210 },
  { x: 640, y: 1330 },
  { x: 1000, y: 1300 },
];

/** A stop on the wide map: 0 is base camp. */
export const getSpot = (stop: number): Point => WIDE_SPOTS[stop];

/** The trail zigzags between these sides (% of the map width). */
const LEFT_X = 34;
const RIGHT_X = 66;
const BASE_CAMP_Y = 150;
const FIRST_CAMP_Y = 440;
const CAMP_GAP = 345;
const CABIN_X = 43;

export interface Point {
  x: number;
  y: number;
}

function isWide(boothCount: number): boolean {
  return MAP_LAYOUT === "wide" && boothCount + 2 <= WIDE_SPOTS.length;
}

function getStops(boothCount: number, width: number): Point[] {
  if (isWide(boothCount)) return WIDE_SPOTS.slice(0, boothCount + 2);
  return Array.from({ length: boothCount + 2 }, (_, i) => ({
    x: ((i === 0 ? 50 : i === boothCount + 1 ? CABIN_X : i % 2 === 1 ? LEFT_X : RIGHT_X) / 100) * width,
    y: i === 0 ? BASE_CAMP_Y : FIRST_CAMP_Y + (i - 1) * CAMP_GAP + (i === boothCount + 1 ? 60 : 0),
  }));
}

export interface Trail {
  points: Point[];
  /** Distance walked at each point, and at each stop. */
  distances: number[];
  stopDistances: number[];
}

type Curve = [start: Point, bend1: Point, bend2: Point, end: Point];

/** On the wide map the path bends smoothly through every camp, whichever way it is heading. */
function getWideCurve(stops: Point[], i: number): Curve {
  const [a, b] = [stops[i], stops[i + 1]];
  const [before, after] = [stops[i - 1] ?? a, stops[i + 2] ?? b];
  const bend1 =
    i === 0 ? { x: a.x, y: a.y + 190 } : { x: a.x + (b.x - before.x) / 5, y: a.y + (b.y - before.y) / 5 };
  if (i === stops.length - 2) {
    const door = { x: b.x, y: b.y + 14 };
    return [a, bend1, { x: door.x - 130, y: door.y + 26 }, door];
  }
  return [a, bend1, { x: b.x - (after.x - a.x) / 5, y: b.y - (after.y - a.y) / 5 }, b];
}

/** The way from one stop to the next. The last one goes round the cabin to reach its front door. */
function getCurves(stops: Point[], i: number, width: number): Curve[] {
  if (isWide(stops.length - 2)) return [getWideCurve(stops, i)];
  const [a, b] = [stops[i], stops[i + 1]];
  const isLast = i === stops.length - 2;
  if (!isLast) {
    const midY = (a.y + b.y) / 2;
    return [[a, { x: a.x, y: midY }, { x: b.x, y: midY }, b]];
  }
  const corner = { x: width - 30, y: b.y - 78 };
  return [
    [a, { x: a.x, y: a.y + 120 }, { x: corner.x, y: corner.y - 90 }, corner],
    [corner, { x: corner.x, y: b.y + 6 }, { x: b.x + 96, y: b.y + 26 }, { x: b.x, y: b.y + 14 }],
  ];
}

/** The path as closely spaced points, for drawing it and planning the owl's flight. */
function measureTrail(stops: Point[], width: number): Trail {
  const points: Point[] = [stops[0]];
  const distances = [0];
  const stopDistances = [0];
  stops.slice(1).forEach((_, i) => {
    for (const [p0, p1, p2, p3] of getCurves(stops, i, width)) {
      const steps = Math.ceil(Math.hypot(p3.x - p0.x, p3.y - p0.y) / 6);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const u = 1 - t;
        const mix = (axis: "x" | "y") =>
          p0[axis] * u ** 3 + 3 * p1[axis] * u * u * t + 3 * p2[axis] * u * t * t + p3[axis] * t ** 3;
        const point = { x: mix("x"), y: mix("y") };
        const last = points[points.length - 1];
        distances.push(distances[distances.length - 1] + Math.hypot(point.x - last.x, point.y - last.y));
        points.push(point);
      }
    }
    stopDistances.push(distances[distances.length - 1]);
  });
  return { points, distances, stopDistances };
}

export interface ForestPlan {
  stops: Point[];
  trail: Trail;
  width: number;
  height: number;
  /** Which side of the cabin door the path arrives on. */
  cabinSide: -1 | 1;
  /** Which stop each booth is at, with base camp before them and the cabin after. */
  places: number[];
  /** On the painted map (see crew/crew.ts) */
  isPainted: boolean;
  lake: Point | null;
  mountains: Point | null;
}

/** Where the owl waits: to the left of a stop, and a bit in front of it */
const WAITS = { x: -104, y: 26 };

/** How far the place where the owl waits is from the path, at the stop that is closest to this spot on it */
export function waitsBeside(trail: Trail, distance: number): Point {
  const stop = trail.stopDistances.reduce((best, at, i) => (Math.abs(at - distance) < Math.abs(trail.stopDistances[best] - distance) ? i : best), 0);
  const path = pointOnTrail(trail, trail.stopDistances[stop]);
  const camp = WIDE_SPOTS[stop];
  return { x: camp.x + WAITS.x - path.x, y: camp.y + WAITS.y - path.y };
}

/** Everything the map needs to know about where things are, for a window this wide. `spots` is for the painted map. */
export function planForest(boothCount: number, windowWidth: number, spots: number[] | null = null): ForestPlan {
  // The path there is painted through all of its camps, whichever booths a player has and in whatever order.
  if (spots) return { ...planForest(WIDE_SPOTS.length - 2, windowWidth), places: [0, ...spots, WIDE_SPOTS.length - 1], isPainted: true };
  const wide = isWide(boothCount);
  const width = wide ? Math.max(WIDE_WIDTH, windowWidth) : windowWidth;
  const stops = getStops(boothCount, width);
  return {
    stops,
    trail: measureTrail(stops, width),
    width,
    height: Math.max(...stops.map((s) => s.y)) + (wide ? WIDE_EDGE_Y : 192),
    cabinSide: wide ? -1 : 1,
    lake: wide && boothCount === 6 ? { x: 990, y: 900 } : null,
    mountains: wide ? { x: 1000, y: 230 } : null,
    places: stops.map((_, i) => i),
    isPainted: false,
  };
}

/** Index of the last value at or below the target, and how far along to the next one. */
function locate(values: number[], target: number): { index: number; fraction: number } {
  let low = 0;
  let high = values.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (values[mid] <= target) low = mid;
    else high = mid;
  }
  const span = values[high] - values[low] || 1;
  return { index: low, fraction: Math.min(1, Math.max(0, (target - values[low]) / span)) };
}

export function pointOnTrail({ points, distances }: Trail, distance: number): Point {
  const { index, fraction } = locate(distances, distance);
  const a = points[index];
  const b = points[index + 1];
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}

/** How far along the trail the closest point to a spot is */
export function distanceNear({ points, distances }: Trail, { x, y }: Point): number {
  const away = points.map((p) => Math.hypot(p.x - x, p.y - y));
  return distances[away.indexOf(Math.min(...away))];
}

/** Positions are kept as stops (2.5 is halfway from stop 2 to 3) so they survive a change of width. */
export function stopToDistance({ stopDistances }: Trail, stop: number): number {
  const index = Math.min(Math.floor(stop), stopDistances.length - 2);
  return stopDistances[index] + (stopDistances[index + 1] - stopDistances[index]) * (stop - index);
}
