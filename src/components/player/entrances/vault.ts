import { CATCHES } from "@/components/player/crew/acts";
import { ANIMAL_SIZE, ANIMAL_UP, CREW_MAP, CREW_ORDER } from "@/components/player/crew/crew";
import { part } from "@/components/player/crew/math";
import { WORLD } from "@/components/player/crew/sky";
import { loadPack, loadShared, openAll, openLater } from "@/components/player/crew/sprites";
import { animal, clamp, drawFilm, H, lerp, picture, shadow, W, type Frames, type Leg, type Pen, type Scene, type Spot } from "@/components/player/entrances/kit";
import { getSpot } from "@/components/player/forest-trail";

/*
 * ---------- Cyber Vault: the hedgehog throws its padlock into the air, and the player is the key ----------
 * The camera follows the padlock up, dives into its keyhole, pushes up the pins, and comes out on the other side, where
 * the question is. The padlock is a film. It is always in the middle of it, so the scene puts it where it belongs.
 */

const THROWN = 420;
const THROW_MS = 1200;
const GONE = 4870;
/** How big the picture of the padlock is on the map */
const LOCK_SIZE = (ANIMAL_SIZE * 0.84) / 2.2;
/** The padlock hides everything behind it. */
const COVERS = 1650;
/** The moments that can be felt, in milliseconds. The pins are pushed up one by one. */
export const LOCK = { leaves: THROWN, dives: 1200, enters: 1820, pins: [2040, 2320, 2570, 2810, 3030, 3230], turns: 3610, opens: 4060, out: 4620 };

/** How far away the camera is from the padlock, by the second */
const WAY: [number, number][] = [
  [0, 177.06],
  [0.2, 172.52],
  [0.42, 154.36],
  [0.7, 86.26],
  [0.95, 40.86],
  [1.2, 18.614],
  [1.42, 8.399],
  [1.62, 3.405],
];
const slope = (i: number) => (WAY[i + 1][1] - WAY[i][1]) / (WAY[i + 1][0] - WAY[i][0]);
const lean = (i: number) => {
  if (i <= 0) return 0;
  if (i >= WAY.length - 1) return slope(WAY.length - 2);
  return (2 * slope(i - 1) * slope(i)) / (slope(i - 1) + slope(i));
};
/** The same smooth line through those points that the film was made with, so the map comes closer along with the padlock */
function distance(second: number) {
  const i = Math.min(WAY.length - 2, Math.max(0, WAY.findLastIndex(([at]) => at <= second)));
  const [[from, a], [to, b]] = [WAY[i], WAY[i + 1]];
  const long = to - from;
  const k = clamp((second - from) / long);
  return a * (1 + 2 * k) * (1 - k) ** 2 + long * lean(i) * k * (1 - k) ** 2 + b * k * k * (3 - 2 * k) + long * lean(i + 1) * k * k * (k - 1);
}

/** The map out of focus, for when the camera is on the padlock. It is small, and gets its blur from being drawn big. */
const SOFTER = 5;
function softenMap(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(WORLD.width / SOFTER), Math.round(WORLD.height / SOFTER)];
  void soften(canvas).catch(() => undefined);
  return canvas;
}
async function soften(canvas: HTMLCanvasElement) {
  const map = new Image();
  map.src = CREW_MAP;
  await map.decode();
  const g = canvas.getContext("2d");
  if (!g) return;
  g.imageSmoothingQuality = "high";
  g.drawImage(map, 0, 0, canvas.width, canvas.height);
  for (const by of [1.5, 1]) {
    for (const [i, [x, y]] of [[by, 0], [-by, 0], [0, by], [0, -by]].entries()) {
      g.globalAlpha = 1 / (i + 2);
      g.drawImage(canvas, x, y);
    }
  }
}

/** The lowest part of the map has nothing but trees. */
const TREES = 270;

/** Lies exactly on the map that is on the screen. Past the edges it goes on as in a mirror, and above the mountains with trees. */
function forest(g: Pen, soft: HTMLCanvasElement, at: Spot) {
  const camp = getSpot(CREW_ORDER.indexOf("hedgehog") + 1);
  const scale = at.size / ANIMAL_SIZE;
  g.save();
  g.translate(at.x - camp.x * scale, at.y - (camp.y - ANIMAL_UP) * scale);
  g.scale(scale, scale);
  for (const col of [-1, 0, 1]) {
    g.save();
    g.translate(col > 0 ? 2 * WORLD.width : 0, 0);
    g.scale(col ? -1 : 1, 1);
    const dense = soft.height / WORLD.height;
    for (const y of [-2 * TREES, -TREES]) g.drawImage(soft, 0, soft.height - TREES * dense, soft.width, TREES * dense, 0, y, WORLD.width, TREES + 1);
    g.restore();
    for (const row of [0, 1]) {
      g.save();
      // A mirrored copy is drawn backwards from its far side.
      g.translate(col > 0 ? 2 * WORLD.width : 0, row > 0 ? 2 * WORLD.height : 0);
      g.scale(col ? -1 : 1, row ? -1 : 1);
      g.drawImage(soft, 0, 0, WORLD.width, WORLD.height);
      g.restore();
    }
  }
  g.restore();
}

/**
 * While it searches, it looks to the front at these moments, and from each of them there are frames into the throw. They
 * end at the 8th frame of it.
 */
const FRONTS = [0, 1915, 3565, 4775];
const FRAME_MS = THROW_MS / 30;
const IN_THROW = 8;
const DROPS = 4950;
const isBall = (now: number) => now >= 5600 && now < 7100;

/** To the closest of those moments. If its lock lies on the ground, it gets it back first: it uncurls again, or picks it up. */
function route(now: number): Leg[] {
  if (now < DROPS) {
    const to = FRONTS.reduce((best, at) => (Math.abs(at - now) < Math.abs(best - now) ? at : best));
    return [{ from: now, to, ms: 90 + 0.38 * Math.abs(to - now), speed: 0 }];
  }
  if (now < 7100) return [{ from: isBall(now) ? 5600 : now, to: FRONTS[3], ms: 180 + 0.42 * (Math.min(now, 5600) - FRONTS[3]), speed: 0 }];
  // All the way around is the same as the start.
  const picks: Leg = { from: Math.max(now, 10100), to: 12399, ms: 80 + 0.21 * (12400 - Math.max(now, 10100)), speed: 0 };
  return now < 10100 ? [{ from: now, to: 10100, ms: 40 + 0.13 * (10100 - now), speed: 4 }, picks] : [picks];
}

export const vault: Scene<{ throw: Frames; doors: Frames[]; lock: Frames; soft: HTMLCanvasElement }> = {
  from: 0,
  ms: 5100,
  opens: 2600,
  // The lock that it threw comes down again on the question page.
  arrives: LOCK.out - 260,
  home: CATCHES,
  route,
  film: {
    name: "vault",
    pace: [
      [THROWN, 0],
      [GONE, (GONE - THROWN) / 1000],
    ],
  },
  async load() {
    const [pack, { lock }] = await Promise.all([loadPack("hedgehog-act"), loadShared()]);
    const doors = await Promise.all([pack.door0, pack.door1, pack.door2, pack.door3].map(openAll));
    const [thrown] = openLater(pack.throw);
    const soft = softenMap();
    return { throw: thrown, doors, soft, lock };
  },
  draw(g, t, cast, at, show, film) {
    const second = t / 1000;
    const size = at.size / ANIMAL_SIZE;
    // The padlock flies up, and the camera ends up right in front of it.
    const up = Math.max(0, second - THROWN / 1000);
    const lock = { x: at.x + 4 * size, y: at.y + (-47 - 385 * up + 458 * up * up) * size };
    const follow = part(t, 300, 1050);
    const from = { x: lerp(W / 2, lock.x, follow), y: lerp(440, lock.y, follow) };
    const to = { x: W / 2, y: lerp(440, H / 2, follow) };
    const scale = Math.min(7, (78.55 / (distance(second) / 2.27 + 0.55)) ** 0.85);

    if (t < COVERS) {
      show.zoomMap({ from, to, scale });
      g.save();
      g.translate(to.x, to.y);
      g.scale(scale, scale);
      g.translate(-from.x, -from.y);
      g.globalAlpha = part(t, 420, 860);
      if (t > 420) forest(g, cast.soft, at);
      g.globalAlpha = 1;
      show.onMap(() => {
        if (t < 0) {
          // Its sudden start doesn't bring back the sign over its head.
          show.body.act(t, at, { mood: isBall(show.body.from) || show.body.from >= 5820 ? 0 : 1 - part(t, show.body.starts, 0) });
          return;
        }
        shadow(g, at);
        const front = Math.max(0, FRONTS.indexOf(Math.round(show.body.momentAt(0))));
        if (t < IN_THROW * FRAME_MS) animal(g, cast.doors[front], t / (IN_THROW * FRAME_MS), at);
        else animal(g, cast.throw, t / THROW_MS, at);
      });
      g.restore();
    }
    if (t >= THROWN && t < GONE) {
      const near = lerp(size, 1, follow);
      const place = { x: to.x + scale * (lock.x - from.x), y: to.y + scale * (lock.y - from.y) };
      if (!film?.isShowing()) {
        // The film takes a moment to start.
        picture(g, cast.lock[0], place.x, place.y, LOCK_SIZE * size * scale);
        return;
      }
      g.save();
      g.translate(place.x, place.y);
      g.scale(near, near);
      g.translate(-W / 2, -H / 2);
      drawFilm(g, film);
      g.restore();
    }
    for (const pin of LOCK.pins) if (t >= pin && t < pin + 40) show.shake(1.6);
    if (t >= LOCK.opens && t < LOCK.opens + 40) show.shake(4);
  },
};
