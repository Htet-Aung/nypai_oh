import type { Look } from "@/components/player/crew/body";
import type { Shots } from "@/components/player/crew/sprites";
import { clamp, easeOut, lerp, painted, random, smooth, TAU } from "@/components/player/crew/math";
import type { Film } from "@/components/player/entrances/film";

/*
 * Shared by the entrances. Each one is a plain function of time that draws on a see-through layer over the page.
 * They draw on a stage of 390 by 844, which always covers the whole screen (see index.ts).
 */
export const W = 390;
export const H = 844;
export type Pen = CanvasRenderingContext2D;
/** The middle of an animal and its size */
export interface Spot {
  x: number;
  y: number;
  size: number;
}

export type Frames = ImageBitmap[];

/** What a scene can do besides drawing */
export interface Show {
  /** Shakes the picture, by this many units at most. The strongest one wins, and it dies down by itself. */
  shake: (by: number) => void;
  /** Draws something that is still on the map, so it stays inside the window that the map is seen through. */
  onMap: (draw: () => void) => void;
  /** The lowest part of the stage that this screen shows */
  floor: () => number;
  /** The camera moves in on the map: `from` on the stage is now in the middle of `to`, this many times as big. */
  zoomMap: (zoom: Zoom) => void;
  /** Where the animal belongs on the question page, once that is open */
  camp: () => Spot;
  /** The animal as it is on the map */
  body: Performer;
}

/** The tapped animal, which goes on with its act from the map. Times are times of the scene. */
export interface Performer {
  /** The moment of its act when the scene began, and the time of the scene then */
  from: number;
  starts: number;
  /** The moment of its act */
  momentAt: (t: number) => number;
  /** Draws it, together with everything that belongs to its act. */
  act: (t: number, at: Spot, look?: Look) => void;
  shadow: (up: number, at: Spot, down?: number) => void;
  /** Uses sharper frames, for when the camera comes close. */
  sharpen: (clips: Record<string, Shots>) => void;
}

/** A part of its act on the way into the scene. It plays from one moment to another, also backwards, in `ms`. */
export interface Leg {
  from: number;
  to: number;
  ms: number;
  /** How fast its act goes at the end. 1 is as fast as always. */
  speed?: number;
}

/** The moment of its act `since` milliseconds after it began. It never changes its speed at once, and goes on as always after the last leg. */
export function follow(now: number, legs: Leg[], since: number): number {
  let [rest, speed, at] = [since, 1, now];
  for (const leg of legs) {
    const ends = leg.speed ?? 1;
    if (rest < leg.ms) {
      const k = rest / leg.ms;
      return (1 + 2 * k) * (1 - k) ** 2 * leg.from + k * (1 - k) ** 2 * leg.ms * speed + k * k * (3 - 2 * k) * leg.to + k * k * (k - 1) * leg.ms * ends;
    }
    rest -= leg.ms;
    [speed, at] = [ends, leg.to];
  }
  return at + rest * speed;
}

export interface Zoom {
  from: { x: number; y: number };
  to: { x: number; y: number };
  scale: number;
}

export interface Scene<Cast> {
  /** All times are in milliseconds. This is when the animal has reached the pose that the scene goes on with. */
  from: number;
  ms: number;
  /** Now the drawing covers the whole screen, and the question takes the place of the map behind it. It waits here for a slow question. */
  opens: number;
  /** When the animal on the question page takes over. Without this that is as soon as the page is there. */
  arrives?: number;
  /** The moment of its act that it goes on from there. Without this it is still in the same act. */
  home?: number;
  /** What it does between the tap and `from`, for any moment of its act that the tap may come at */
  route?: (now: number) => Leg[];
  /** The scene begins with the tap at this time, and the animal follows its route meanwhile. */
  begins?: (now: number) => number;
  /** Plays along with a film. `pace` maps moments of the scene to seconds of the film. */
  film?: {
    name: FilmName;
    pace: [at: number, second: number][];
    /** The drawing doesn't have to fit the film exactly, so it moves evenly even if the film doesn't. */
    isLoose?: boolean;
  };
  load: () => Promise<Cast>;
  /** `at` is where the animal is. */
  draw: (g: Pen, t: number, cast: Cast, at: Spot, show: Show, film: Film | null) => void;
}
export type FilmName = "smoke" | "cotton" | "bulb" | "vault" | "pit";

/** Reads a value off a line through these points. */
export function between(points: [from: number, to: number][], at: number): number {
  const next = points.findIndex(([from]) => from >= at);
  if (next === 0) return points[0][1];
  if (next < 0) return points[points.length - 1][1];
  const [[a, from], [b, to]] = [points[next - 1], points[next]];
  return lerp(from, to, (at - a) / (b - a));
}

interface Pose {
  /** Squashes it onto its feet, or stretches it when below zero */
  squash?: number;
  lean?: number;
}

/** An animal that stands on its feet, drawn the same way as on the map and on the question page (see Stage) */
function stand(g: Pen, picture: CanvasImageSource | undefined, { x, y, size }: Spot, { squash = 0, lean = 0 }: Pose) {
  // Not open yet (see openLater)
  if (!picture) return;
  const wide = size / 0.76;
  g.save();
  g.translate(x, y + size * 0.38);
  g.rotate(lean);
  g.scale(1 + squash * 0.6, 1 - squash);
  g.drawImage(picture, -wide / 2, -wide / 2 - size * 0.38, wide, wide);
  g.restore();
}

/** One frame of a clip, from 0 at its start to 1 at its end */
export const animal = (g: Pen, frames: Frames, progress: number, spot: Spot, pose: Pose = {}) => stand(g, frames[Math.round(clamp(progress) * (frames.length - 1))], spot, pose);

/** One frame of a clip that goes round and round */
export const spinning = (g: Pen, frames: Frames, turns: number, spot: Spot, pose: Pose = {}) => {
  const { length } = frames;
  stand(g, frames[((Math.floor(turns * length) % length) + length) % length], spot, pose);
};

export function picture(g: Pen, image: CanvasImageSource, x: number, y: number, size: number, turn = 0, alpha = 1) {
  if (alpha <= 0 || size <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, alpha);
  g.translate(x, y);
  g.rotate(turn);
  g.drawImage(image, -size / 2, -size / 2, size, size);
  g.restore();
}

/** Soft light in a colour like "#ff9a3c" */
export function light(g: Pen, x: number, y: number, r: number, color: string, alpha: number) {
  if (alpha <= 0 || r <= 0) return;
  const glow = painted(`light ${color}`, 128, (pen) => {
    const fill = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, `${color}ff`);
    fill.addColorStop(0.35, `${color}66`);
    fill.addColorStop(1, `${color}00`);
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 128, 128);
  });
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(glow, x - r, y - r, r * 2, r * 2);
  g.restore();
}

/** The animal's own shadow, the same one as on the map and on the question page */
let ownShadow: CanvasImageSource | null = null;
export const setShadow = (picture: CanvasImageSource) => {
  ownShadow = picture;
};

/** `alpha` goes from 0 while it is high up to 1 when it stands. `share` is less than 1 while one shadow fades into another. */
export function shadow(g: Pen, { x, y, size }: Spot, alpha = 1, shade = ownShadow, share = 1) {
  if (alpha * share <= 0 || !shade) return;
  const wide = (size / 0.7) * (0.75 + 0.25 * alpha);
  g.save();
  g.globalAlpha = Math.min(1, alpha) * share;
  g.drawImage(shade, x - wide / 2, y - wide / 2, wide, wide);
  g.restore();
}

interface Landing {
  from: number;
  lands: number;
  /** Where it ends up */
  home: Spot;
  puff: Frames;
  shake: (by: number) => void;
  shade?: CanvasImageSource;
  /** Its shadow while it lies on its belly, and how much of it lies */
  lying?: { shade?: CanvasImageSource; down: number };
  /** The campfire, from the middle of an animal of size 1, if the shadow would fall on it */
  fire?: { x: number; y: number };
}

const fireHole = () =>
  painted("fire hole", 64, (pen) => {
    const fill = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    fill.addColorStop(0.55, "#000");
    fill.addColorStop(1, "#0000");
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 64, 64);
  });

/** An animal that drops from above the screen onto the question page. It is closer to the player up there. */
export function landOnPage(g: Pen, t: number, { from, lands, home, puff, shake, shade, lying, fire }: Landing, draw: (at: Spot, pose: Pose) => void) {
  const k = clamp((t - from) / (lands - from));
  const size = home.size * lerp(1.9, 1, k);
  const since = t - lands;
  const down = lying?.shade ? lying.down : 0;
  // It lies on the ground, so it goes behind the smoke that is already drawn.
  g.save();
  g.globalCompositeOperation = "destination-over";
  shadow(g, home, 0.15 + 0.85 * k ** 3, shade, 1 - down);
  if (down) shadow(g, home, 0.15 + 0.85 * k ** 3, lying?.shade, down);
  g.restore();
  // Only the sheep has this, and nothing else is drawn yet then, so it only takes the shadow away.
  if (fire) {
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.drawImage(fireHole(), home.x + (fire.x - 0.21) * home.size, home.y + (fire.y - 0.27) * home.size, 0.42 * home.size, 0.42 * home.size);
    g.restore();
  }
  if (since >= 0 && since < 50) shake(6);
  const dust = since / 480;
  if (dust > 0 && dust < 1) {
    for (let i = 0; i < 12; i++) {
      const way = (i / 12) * TAU;
      const far = home.size * (0.25 + 0.5 * easeOut(dust));
      picture(g, puff[i % puff.length], home.x + Math.cos(way) * far, home.y + home.size * 0.36 + Math.sin(way) * far * 0.3, home.size * (0.2 + 0.2 * dust), way, 0.85 * (1 - dust));
    }
  }
  const pose = since < 0 ? { squash: -0.1 * k, lean: 0.16 * (1 - k) } : { squash: 0.24 * Math.exp(-since / 90) * Math.cos(since * 0.026) };
  draw({ x: home.x + 34 * (1 - k), y: lerp(-size, home.y, k ** 1.7), size }, pose);
}

/** The film goes a little past the edges, because the picture shakes. */
const SPARE = 12;
export function drawFilm(g: Pen, film: Film, x = 0, y = 0, alpha = 1) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  g.drawImage(film.canvas, x - SPARE, y - SPARE, W + 2 * SPARE, H + 2 * SPARE);
  g.restore();
}

/** The wool of the sheep */
export const tuft = (g: Pen, wool: Frames, i: number, x: number, y: number, size: number, alpha: number, turn: number) => picture(g, wool[i % wool.length], x, y, size, turn, alpha);

export { clamp, easeOut, lerp, random, smooth, TAU };
