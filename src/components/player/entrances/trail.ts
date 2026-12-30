import { SEARCHES } from "@/components/player/crew/acts";
import { part } from "@/components/player/crew/math";
import { loadPack, openAll, openLater } from "@/components/player/crew/sprites";
import { getFire, prepareFire } from "@/components/player/entrances/burn";
import { animal, clamp, easeOut, H, lerp, light, random, shadow, TAU, W, type Frames, type Leg, type Pen, type Scene, type Spot } from "@/components/player/entrances/kit";

/* ---------- Pathfinder: the wind takes the map from the bear, blows it off the screen, and brings it back: it slaps onto the whole screen, the trail leads to the X, and it burns away from there ---------- */

/** The map measures 1000 by 1500, and the X is here. */
const PAPER = { width: 1000, height: 1500 };
type Point = [x: number, y: number];
const SPOT: Point = [690, 330];
const STOPS: Point[] = [[230, 1230], [330, 1120], [250, 980], [420, 890], [640, 960], [770, 830], [650, 690], [420, 660], [330, 520], [470, 400], SPOT];
/** A smooth line through all the stops */
const WAY = STOPS.slice(0, -1).flatMap((b, i) => {
  const [a, c, d] = [STOPS[Math.max(0, i - 1)], STOPS[i + 1], STOPS[Math.min(STOPS.length - 1, i + 2)]];
  return Array.from({ length: 24 }, (_, step): Point => {
    const t = step / 24;
    const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    return [at(0), at(1)];
  });
});
const RED = "#c4161c";

/** The wind comes up, the bear loses its map, and that has left the screen */
export const GUST = 270;
export const LETS_GO = 900;
const AWAY = 1720;
/** It is blown back in and hits the screen, and the camera moves in on it, so the trail can start */
export const RETURNS = 1840;
export const SLAPS = 2460;
const DIVES = SLAPS + 380;
const STARTS = DIVES + 420;

/** The map has its own clock, in seconds. The trail starts at 0.8. */
const TRAIL_FROM = 0.8;
const toMapTime = (t: number) => TRAIL_FROM + (Math.max(0, t - STARTS) / 1000) * 1.12;
export const fromMapTime = (u: number) => STARTS + ((u - TRAIL_FROM) / 1.12) * 1000;
/** When the map catches fire at the X, and how long until it is gone */
export const BURNS = fromMapTime(3.68);
export const BURNS_MS = 1650;
/** Where the open map is when the bear loses it, in parts of the bear's size, and how it lies: on its side, seen from below */
const HELD = { x: 0.19, y: 0.145, wide: 0.3, turn: 1.47, tilt: 1.93 };

const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const noise = (i: number, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453;
  return v - Math.floor(v);
};

/** One stroke of a wet brush */
function brush(g: Pen, from: Point, to: Point, done: number) {
  if (done <= 0) return;
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy);
  const edge = (side: 1 | -1, i: number): Point => {
    const s = (i / 26) * done;
    const wide = side * (15 * Math.min(1, 0.45 + s * 6) * (1 - 0.35 * s) + (noise(i, side + 40) - 0.5) * 1.8) + Math.sin(s * 3) * 9;
    return [from[0] + dx * s - (dy / long) * wide, from[1] + dy * s + (dx / long) * wide];
  };
  g.fillStyle = RED;
  g.beginPath();
  for (let i = 0; i <= 26; i++) g.lineTo(...edge(1, i));
  for (let i = 26; i >= 0; i--) g.lineTo(...edge(-1, i));
  g.closePath();
  g.fill();
}

/** How the map sticks to the screen before the camera moves in. It covers all of it. */
const POSTER = { zoom: 0.68, turn: -0.03 };

/** The torn edge of the map */
const TORN: Point[] = [0, 1, 2, 3].flatMap((side) =>
  Array.from({ length: side % 2 ? 34 : 24 }, (_, i): Point => {
    const along = i / (side % 2 ? 34 : 24);
    const nick = noise(side * 50 + i, 9);
    const deep = 5 + 17 * noise(side * 50 + i, 8) + (nick > 0.9 ? 30 : 0);
    if (side === 0) return [along * PAPER.width, deep];
    if (side === 1) return [PAPER.width - deep, along * PAPER.height];
    if (side === 2) return [(1 - along) * PAPER.width, PAPER.height - deep];
    return [deep, (1 - along) * PAPER.height];
  })
);
function tear(g: Pen, scale: number) {
  g.beginPath();
  for (const [x, y] of TORN) g.lineTo(x * scale, y * scale);
  g.closePath();
}

/** The window on the map. It follows the trail and marks the X. `dive` is how far the camera has moved in, and `hit` how much bigger it still is from the slap. */
function followTrail(g: Pen, u: number, paper: ImageBitmap, dive = 1, hit = 0) {
  const way = seg(u, 0.8, 2.95);
  const walked = way < 0.2 ? (way * way) / 0.32 : way > 0.8 ? 1 - ((1 - way) * (1 - way)) / 0.32 : (way - 0.1) / 0.8;
  const strokes = [seg(u, 2.95, 3.08), seg(u, 3.15, 3.28)];
  const head = walked * (WAY.length - 1);
  const last = Math.min(WAY.length - 2, Math.floor(head));
  const tip: Point = walked >= 1 ? SPOT : [lerp(WAY[last][0], WAY[last + 1][0], head % 1), lerp(WAY[last][1], WAY[last + 1][1], head % 1)];
  const near = inOut(seg(u, 2.8, 3.15));
  // Close enough that the edges of the paper stay outside the screen
  const zoom = POSTER.zoom * (lerp(1.42, 1.5, Math.sin(walked * Math.PI)) / POSTER.zoom) ** dive;
  // Closing in on a spot looks straight when it comes to the middle as fast as everything grows.
  const aim = dive < 1 ? (1 - POSTER.zoom / zoom) / (1 - POSTER.zoom / 1.42) : 1;
  const thump = Math.max(strokes[0] >= 1 ? 1 - seg(u, 3.08, 3.23) : 0, strokes[1] > 0 ? 1 - seg(u, 3.28, 3.46) : 0) * 8;
  const x = lerp(PAPER.width / 2, lerp(Math.min(810, Math.max(190, tip[0])), SPOT[0], near), aim);
  const y = lerp(PAPER.height / 2, lerp(Math.min(1170, Math.max(330, tip[1])), SPOT[1], near), aim);

  g.save();
  g.beginPath();
  g.rect(-14, -14, W + 28, H + 28);
  g.clip();
  g.translate(W / 2 + Math.sin(u * 71) * thump, H / 2 - 20 * (1 - near) * dive + Math.cos(u * 93) * thump);
  g.rotate(lerp(POSTER.turn, (1 - walked) * -0.12 + Math.sin(walked * 5) * 0.05, dive));
  g.scale(zoom * (1 + hit), zoom * (1 + hit));
  g.translate(-x, -y);
  g.fillStyle = "#2a1808";
  g.fillRect(-900, -900, 2800, 3300);
  g.drawImage(paper, 0, 0, PAPER.width, PAPER.height);
  if (dive < 1) {
    g.restore();
    return;
  }

  g.strokeStyle = "#8d2b14";
  g.lineWidth = 8;
  g.lineCap = "round";
  g.setLineDash([15, 19]);
  g.beginPath();
  WAY.slice(0, last + 1).forEach((point) => g.lineTo(...point));
  g.lineTo(...tip);
  g.stroke();
  g.setLineDash([]);

  g.translate(...SPOT);
  light(g, 0, 0, 170, "#ff5a3c", 0.32 * strokes[1]);
  brush(g, [-62, -66], [62, 64], easeOut(strokes[0]));
  brush(g, [64, -62], [-60, 68], easeOut(strokes[1]));
  const splat = easeOut(seg(u, 3.23, 3.43));
  g.fillStyle = RED;
  for (let i = 0; i < 16 && splat > 0; i++) {
    const to = noise(i, 60) * TAU;
    const far = (60 + noise(i, 61) * 60) * splat;
    g.beginPath();
    g.arc(Math.cos(to) * far, Math.sin(to) * far, 2 + noise(i, 62) * 4, 0, TAU);
    g.fill();
  }
  g.restore();
}

function sign(g: Pen, text: string, alpha: number) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  g.font = `700 25px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const wide = g.measureText(text).width + 48;
  g.fillStyle = "#0b1233e6";
  g.beginPath();
  g.roundRect(W / 2 - wide / 2, 93, wide, 54, 18);
  g.fill();
  g.fillStyle = "#ffcf3f";
  g.fillText(text, W / 2, 121);
  g.restore();
}

/** Both sides of the loose map, small enough to bend it in strips */
const LOOSE = 0.6;
type Sides = [front: HTMLCanvasElement, back: HTMLCanvasElement];
function cutOut(paper: ImageBitmap): Sides {
  return [true, false].map((isFront) => {
    const canvas = document.createElement("canvas");
    canvas.width = PAPER.width * LOOSE;
    canvas.height = PAPER.height * LOOSE;
    const g = canvas.getContext("2d");
    if (g) {
      tear(g, LOOSE);
      g.clip();
      g.drawImage(paper, 0, 0, canvas.width, canvas.height);
      // The back is blank, and only a little of the front shows through.
      g.fillStyle = "#ecd299d9";
      if (!isFront) g.fillRect(0, 0, canvas.width, canvas.height);
    }
    return canvas;
  }) as Sides;
}

interface Sheet {
  x: number;
  y: number;
  wide: number;
  turn: number;
  /** 1 shows its front, -1 its back, and 0 its edge. */
  flip: number;
  wave: number;
  phase: number;
}

const STRIPS = 26;
/** A sheet of paper that bends in the wind */
function loosePaper(g: Pen, sides: Sides, { x, y, wide, turn, flip, wave, phase }: Sheet) {
  const side = sides[flip >= 0 ? 0 : 1];
  const high = wide * 1.5;
  const strip = high / STRIPS;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(Math.max(0.06, Math.abs(flip)) * (flip < 0 ? -1 : 1), 1);
  for (let i = 0; i < STRIPS; i++) {
    const v = i / STRIPS;
    const bend = Math.sin(phase + v * 5.2);
    const slope = Math.cos(phase + v * 5.2);
    const w = wide * (1 + 0.5 * wave * bend);
    const left = -w / 2 + wave * wide * 0.7 * bend;
    const top = -high / 2 + i * strip;
    g.drawImage(side, 0, v * side.height, side.width, side.height / STRIPS, left, top, w, strip + 0.7);
    g.fillStyle = slope > 0 ? `rgba(255,246,214,${(0.9 * wave * slope).toFixed(3)})` : `rgba(48,22,4,${(-1.9 * wave * slope).toFixed(3)})`;
    if (wave > 0.004) g.fillRect(left + w * 0.03, top, w * 0.94, strip + 0.7);
  }
  g.restore();
}

/** A smooth way through these points. `k` goes from 0 to 1. */
function along(stops: Point[], k: number): Point {
  const at = clamp(k) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(at));
  const s = at - i;
  const [a, b, c, d] = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(stops.length - 1, i + 2)]];
  const on = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * s + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * s * s + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * s ** 3);
  return [on(0), on(1)];
}

/** How wide the loose map is when it leaves the screen. It doesn't depend on how far the forest is zoomed out. */
const OUT_WIDE = 230;

/** Out of the paws, a moment just out of reach, and then off to the right */
function blowAway(g: Pen, t: number, bear: Spot, sides: Sides) {
  const k = clamp((t - LETS_GO) / (AWAY - LETS_GO));
  if (k >= 1) return;
  const [x0, y0] = [bear.x + bear.size * HELD.x, bear.y + bear.size * HELD.y];
  const reach = bear.size;
  const way: Point[] = [[x0, y0], [x0 + reach * 0.16, y0 - reach * 0.42], [x0 + reach * 0.3, y0 - reach * 0.36], [lerp(x0, W, 0.6), y0 - reach * 0.75], [W + OUT_WIDE, y0 - 190]];
  const [x, y] = along(way, k ** 1.25);
  const wide = lerp(lerp(bear.size * HELD.wide, bear.size * 0.5, part(k, 0, 0.35)), OUT_WIDE, part(k, 0.4, 1));
  const turn = lerp(HELD.turn, 0.35, part(k, 0, 0.35)) + 0.28 * Math.sin(k * 17) + 1.5 * part(k, 0.55, 1);
  loosePaper(g, sides, { x, y, wide, turn, flip: Math.cos(HELD.tilt + part(k, 0, 1) * Math.PI * 1.7), wave: lerp(0.05, 0.15, part(k, 0, 0.2)), phase: t * 0.024 });
}

/** In from the left, tumbling, and flat against the screen */
function blowBack(g: Pen, t: number, sides: Sides) {
  const k = clamp((t - RETURNS) / (SLAPS - RETURNS));
  if (k <= 0) return;
  const rush = clamp((k - 0.5) / 0.5) ** 2;
  const [x, y] = along([[-OUT_WIDE, H * 0.2], [W * 0.3, H * 0.27], [W * 0.62, H * 0.42], [W / 2, H / 2]], k);
  // It darkens the screen just before it hits.
  g.fillStyle = `rgba(20, 10, 2, ${(0.5 * rush).toFixed(3)})`;
  g.fillRect(-14, -14, W + 28, H + 28);
  loosePaper(g, sides, {
    x,
    y,
    wide: lerp(OUT_WIDE, PAPER.width * POSTER.zoom * 1.08, rush),
    turn: lerp(-1.5, POSTER.turn, part(k, 0, 0.85)),
    flip: Math.cos((1 - k) ** 1.3 * Math.PI * 2),
    wave: lerp(0.15, 0.05, rush),
    phase: t * 0.024,
  });
}

/** Streaks of wind and leaves that cross the whole screen. `strong` is from 0 to 1. */
function wind(g: Pen, t: number, strong: number) {
  if (strong <= 0) return;
  g.save();
  g.lineCap = "round";
  g.strokeStyle = "#ffffff";
  for (let i = 0; i < 18; i++) {
    const long = 130 + 170 * noise(i, 20);
    const at = ((t * (0.95 + 0.6 * noise(i, 21)) + noise(i, 22) * 1400) % 1400) - 500;
    const heightAt = (x: number) => H * ((i + noise(i, 23)) / 18) + 13 * Math.sin(x * 0.012 + i) - 0.05 * x;
    g.globalAlpha = strong * (0.16 + 0.34 * noise(i, 24));
    g.lineWidth = 1.2 + 2.2 * noise(i, 25);
    g.beginPath();
    for (let n = 0; n <= 14; n++) g.lineTo(at + (long * n) / 14, heightAt(at + (long * n) / 14));
    // Some of them curl at the front.
    if (i % 4 === 0) g.arc(at + long, heightAt(at + long) - 14, 14, Math.PI / 2, -Math.PI * 0.9, true);
    g.stroke();
  }
  for (let i = 0; i < 22; i++) {
    const x = ((t * (0.62 + 0.4 * noise(i, 30)) + noise(i, 31) * 900) % 900) - 250;
    const r = 6 + 7 * noise(i, 33);
    g.save();
    g.globalAlpha = Math.min(1, strong * 1.6);
    g.translate(x, H * noise(i, 32) + 34 * Math.sin(t * 0.006 + i * 2) - 0.1 * x);
    g.rotate(t * 0.008 * (0.6 + noise(i, 34)) + i);
    g.scale(1, 0.25 + 0.75 * Math.abs(Math.sin(t * 0.009 + i)));
    g.fillStyle = ["#6fae3c", "#4c8a34", "#d98b2b", "#b9c24a"][i % 4];
    g.beginPath();
    g.moveTo(-r, 0);
    g.quadraticCurveTo(0, -r * 0.85, r, 0);
    g.quadraticCurveTo(0, r * 0.85, -r, 0);
    g.fill();
    g.restore();
  }
  g.restore();
}

/** The map as it is once the X is on it, a little past the edges of the screen */
const SPARE = 12;
const SHARP = 1.9;
let sheet: HTMLCanvasElement | null = null;
/** Whether `sheet` holds the map of the scene that is playing */
let isPhotographed = false;
function photograph(paper: ImageBitmap): HTMLCanvasElement {
  sheet ??= document.createElement("canvas");
  sheet.width = Math.round((W + 2 * SPARE) * SHARP);
  sheet.height = Math.round((H + 2 * SPARE) * SHARP);
  const g = sheet.getContext("2d");
  if (g) {
    g.setTransform(SHARP, 0, 0, SHARP, SPARE * SHARP, SPARE * SHARP);
    followTrail(g, 3.6, paper);
  }
  return sheet;
}

/** Flakes of ash that come off the edge of the hole and fall off the screen */
function ash(g: Pen, t: number) {
  for (let i = 0; i < 34; i++) {
    const born = 180 + 1050 * random(i + 5);
    const s = (t - BURNS - born) / 1000;
    if (s <= 0) continue;
    const way = random(i + 21) * TAU;
    const far = reachAt(BURNS + born) * 0.8;
    const x = W / 2 + Math.cos(way) * far * 0.8 + 26 * Math.sin(s * 3.4 + i);
    const y = H / 2 + Math.sin(way) * far + 60 * s + 640 * s * s;
    if (y > H + 20) continue;
    const r = 2.5 + 5.5 * random(i + 40);
    g.save();
    g.translate(x, y);
    g.rotate(i + s * (random(i) - 0.5) * 9);
    g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(s * 6 + i)));
    g.fillStyle = i % 4 === 0 ? "#ff8a35" : i % 2 ? "#2a211e" : "#4a3a30";
    g.beginPath();
    for (let k = 0; k < 6; k++) g.lineTo(Math.cos((k / 6) * TAU) * r * (0.6 + 0.6 * random(i * 6 + k)), Math.sin((k / 6) * TAU) * r * (0.6 + 0.6 * random(i * 7 + k)));
    g.fill();
    g.restore();
  }
}

/** How far the hole has got. It catches slowly, and then eats its way out. */
const reachAt = (t: number) => 760 * clamp((t - BURNS) / BURNS_MS) ** 1.75;

function burnAway(g: Pen, t: number, paper: ImageBitmap) {
  const reach = reachAt(t);
  const fire = getFire();
  const [wide, high] = [W + 2 * SPARE, H + 2 * SPARE];
  if (!isPhotographed) fire?.setPaper(photograph(paper), wide, high);
  if (!isPhotographed && !fire) photograph(paper);
  isPhotographed = true;
  if (fire) g.drawImage(fire.burn({ x: wide / 2, y: high / 2 }, reach, (t - BURNS) / 1000), -SPARE, -SPARE, wide, high);
  else if (sheet) {
    // Without the graphics chip it is just a hole.
    g.save();
    g.beginPath();
    g.rect(-SPARE, -SPARE, wide, high);
    g.arc(W / 2, H / 2, reach, 0, TAU, true);
    g.clip();
    g.drawImage(sheet, -SPARE, -SPARE, wide, high);
    g.restore();
  }
  ash(g, t);
}

/** Back to the first moment of reading its map, which is how it holds it when the wind comes. The wind is already on its way. */
function route(now: number): Leg[] {
  const back = (from: number, to: number): Leg => ({ from, to, ms: 280 + 0.12 * Math.abs(to - from), speed: 0 });
  if (now < 1650) return [back(now, 0)];
  if (now < 3300) return [back(now, 3299)];
  // It looks up, or around: the shortest way back
  if (now < 5800) return [back(now, 3300)];
  if (now < 8350) return [back(now, 8350)];
  return [{ from: now, to: now, ms: 280, speed: 0 }];
}

/** The hole that burns has not reached the bear on the question page yet. */
const LOOKS = BURNS + 620;

export const trail: Scene<{ act: Frames; grab: Frames; paper: ImageBitmap; sides: Sides }> = {
  from: GUST,
  ms: BURNS + 2450,
  opens: SLAPS + 60,
  arrives: LOOKS,
  home: SEARCHES,
  route,
  async load() {
    const pack = await loadPack("bear-act");
    const [act, [paper]] = await Promise.all([openAll(pack.act), openAll(pack.paper)]);
    const [grab] = openLater(pack.grab);
    isPhotographed = false;
    void prepareFire();
    return { act, grab, paper, sides: cutOut(paper) };
  },
  draw(g, t, cast, at, show) {
    if (t >= BURNS) {
      burnAway(g, t, cast.paper);
      if (t < BURNS + 60) show.shake(2);
      return;
    }
    if (t < SLAPS) {
      const blows = part(t, show.body.starts, LETS_GO) * (1 - 0.6 * part(t, AWAY - 100, AWAY + 200)) + 0.6 * part(t, RETURNS - 150, RETURNS + 200);
      show.shake(1.5 * blows);
      show.onMap(() => {
        const pushed = 0.09 * part(t, show.body.starts, LETS_GO) * (1 - part(t, LETS_GO, LETS_GO + 160)) + 0.012 * Math.sin(t * 0.05) * blows;
        const aside = 0.03 * part(t, GUST, LETS_GO);
        if (t < GUST) {
          show.body.act(t, at, { nudge: { lean: pushed } });
          return;
        }
        shadow(g, at);
        const breath = 0.012 * Math.sin(show.body.momentAt(GUST) * 0.0032) * (1 - part(t, GUST, GUST + 300));
        if (t < LETS_GO) {
          // The wind gets under its map, and it holds on with both paws.
          animal(g, cast.act, (t - GUST) / (LETS_GO - GUST), { ...at, x: at.x + aside * at.size }, { lean: pushed, squash: breath + 0.05 * Math.sin(part(t, GUST, LETS_GO) * Math.PI) });
          return;
        }
        // It jumps after its map three times, once for each swipe in its frames.
        const k = clamp((t - LETS_GO) / 1000);
        const hop = k < 0.94 ? Math.sin(clamp(((k * 30) % 9.4) / 8) * Math.PI) : 0;
        animal(g, cast.grab, k, { ...at, x: at.x + at.size * (aside + 0.1 * part(k, 0, 0.85)), y: at.y - 0.13 * at.size * hop }, { lean: pushed + 0.07 * hop, squash: -0.06 * hop });
      });
      wind(g, t, blows);
      if (t > LETS_GO) blowAway(g, t, at, cast.sides);
      blowBack(g, t, cast.sides);
      return;
    }
    const since = t - SLAPS;
    if (since < 60) show.shake(12);
    const dive = part(t, DIVES, STARTS);
    const u = toMapTime(t);
    followTrail(g, u, cast.paper, dive, 0.08 * Math.exp(-since / 95) * Math.cos(since * 0.03));
    sign(g, "X marks the spot", seg(u, 3.25, 3.35) * (1 - seg(u, 3.55, 3.68)));
  },
};
