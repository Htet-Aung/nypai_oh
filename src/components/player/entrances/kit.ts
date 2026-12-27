import { CAMP_VIEW } from "@/components/quest/camp-model";
import type { Solid } from "@/components/quest/solid";

/*
 * Shared by the entrances. Each one is a plain function of time that draws on a see-through layer over the page.
 * They draw on a stage of 390 by 844, which always covers the whole screen (see index.ts).
 */
export const W = 390;
export const H = 844;
export type Pen = CanvasRenderingContext2D;
export type Spot = [x: number, y: number, size: number];
export interface Cast {
  model: Solid;
  /** The colours of the map, for the pixels it breaks into (see pixels.ts) */
  colors?: string[];
}
/** `t` waits while the question is still loading, and `clock` keeps running. In seconds. */
export type Draw = (g: Pen, c: Cast, t: number, clock: number) => void;
interface Pose { tip?: number; spin?: number; partSpin?: number; partRoll?: number; partUp?: number; sx?: number; sy?: number; a?: number }

/** Where the icon stands on the question page. Set once that page is there. */
export const HOME = { x: 195, y: 164, size: 124 };
/** What index.ts and `page` tell each other */
export const view = {
  /** Canvas pixels in a pixel of the screen */
  ratio: 1,
  /** From the screen to the stage */
  toStage: null as DOMMatrix | null,
  /** How the page under the layer is moved in this frame */
  page: null as DOMMatrix | null,
  /** Whether the icon is in this frame */
  hasModel: false,
};

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const out = (t: number) => 1 - (1 - t) ** 3;
export const into = (t: number) => t ** 3;
export const back = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
/** The same random numbers every time */
export const rnd = (i: number, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453;
  return v - Math.floor(v);
};

const pictures = new Map<string, HTMLCanvasElement>();

/**
 * A picture that is painted once and then reused, because phones are slow at gradients, shadows and letters.
 * It measures `w` by `h` on the stage, with `sharp` pixels to each unit.
 */
export function picture(key: string, w: number, h: number, sharp: number, paint: (pen: Pen) => void): HTMLCanvasElement {
  let done = pictures.get(key);
  if (!done) {
    done = document.createElement("canvas");
    done.width = Math.ceil(w * sharp);
    done.height = Math.ceil(h * sharp);
    const pen = done.getContext("2d")!;
    pen.scale(sharp, sharp);
    paint(pen);
    pictures.set(key, done);
  }
  return done;
}

export function glow(g: Pen, x: number, y: number, r: number, color: string, a: number) {
  if (a <= 0 || r <= 0) return;
  const light = picture("glow" + color, 2, 2, 64, (pen) => {
    const f = pen.createRadialGradient(1, 1, 0, 1, 1, 1);
    f.addColorStop(0, color + "ff");
    f.addColorStop(0.35, color + "66");
    f.addColorStop(1, color + "00");
    pen.fillStyle = f;
    pen.fillRect(0, 0, 2, 2);
  });
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha *= clamp(a);
  g.drawImage(light, x - r, y - r, r * 2, r * 2);
  g.restore();
}

/**
 * Shows the page that is under the layer: cuts a hole over the whole stage, or over the clip that is set.
 * The page moves along with everything the pen is doing at that moment. With `isPath`, the hole is the path that
 * was just drawn, which is a lot faster than a clip with many parts.
 */
export function page(g: Pen, scale = 1, cx = W / 2, cy = H / 2, isPath = false) {
  if (!view.toStage) return;
  view.page = new DOMMatrix()
    .scale(1 / view.ratio)
    .multiply(g.getTransform())
    .translate(cx, cy)
    .scale(scale)
    .translate(-cx, -cy)
    .multiply(view.toStage);
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = 1;
  g.fillStyle = "#000";
  if (isPath) g.fill();
  else {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  }
  g.restore();
}

export function shade(g: Pen, color: string, a: number) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = clamp(a);
  g.fillStyle = color;
  g.fillRect(-30, -30, W + 60, H + 60);
  g.restore();
}

export const shake = (g: Pen, t: number, amount: number) => g.translate(Math.sin(t * 71) * amount, Math.cos(t * 93) * amount);

export function label(g: Pen, text: string, x: number, y: number, size: number, color: string, a: number) {
  if (a <= 0) return;
  const [w, h] = [text.length * size * 0.8 + 32, size * 2 + 16];
  const words = picture(["label", text, size, color].join(), w, h, 2, (pen) => {
    pen.font = `700 ${size}px Fredoka, sans-serif`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.shadowColor = "rgba(0,0,0,.55)";
    pen.shadowBlur = 16;
    pen.fillStyle = color;
    pen.fillText(text, w / 2, h / 2);
  });
  g.save();
  g.globalAlpha *= clamp(a);
  g.drawImage(words, x - w / 2, y - h / 2, w, h);
  g.restore();
}

/** Words on a dark plate, readable on anything */
export function sign(g: Pen, text: string, y: number, color: string, a: number) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha *= clamp(a);
  g.font = "700 25px Fredoka, sans-serif";
  const w = g.measureText(text).width + 48;
  g.fillStyle = "#0b1233e6";
  g.beginPath();
  g.roundRect(195 - w / 2, y - 27, w, 54, 18);
  g.fill();
  g.restore();
  label(g, text, 195, y, 25, color, a);
}

/** The size of the icon's element, before it is stretched to where it belongs */
export const MODEL_BOX = 453;

/** Shows the icon, which always lies on top of everything else. */
export function model(g: Pen, c: Cast, x: number, y: number, size: number, p: Pose = {}) {
  if (p.a !== undefined && p.a <= 0) return;
  const rad = Math.PI / 180;
  c.model.set("partSpin", (p.partSpin ?? 0) * rad);
  c.model.set("partRoll", (p.partRoll ?? 0) * rad);
  c.model.set("partUp", p.partUp ?? 0);
  c.model.draw(p.tip ?? 0, p.spin ?? 0);
  const s = (size * CAMP_VIEW) / 64;
  // It lies over the drawing instead of being copied into it. That is sharper, and a lot less work for a phone.
  const to = new DOMMatrix()
    .scale(1 / view.ratio)
    .multiply(g.getTransform())
    .translate(x, y)
    .scale((p.sx ?? 1) * (s / MODEL_BOX), (p.sy ?? 1) * (s / MODEL_BOX))
    .translate(-MODEL_BOX / 2, -MODEL_BOX / 2);
  const { style } = c.model.canvas;
  style.transform = `matrix(${[to.a, to.b, to.c, to.d, to.e, to.f].map((v) => v.toFixed(4)).join()})`;
  style.opacity = String(p.a ?? 1);
  view.hasModel = true;
}

/** Brings the icon to its place on the question page. */
export function settle(g: Pen, c: Cast, t: number, a: number, b: number, from: Spot, p: Pose = {}) {
  const k = inOut(seg(t, a, b));
  model(g, c, lerp(from[0], HOME.x, k), lerp(from[1], HOME.y, k), lerp(from[2], HOME.size, k), p);
}

/** Four puffs of steam next to each other, painted ahead of time like the rocket's smoke */
const PUFFS = { file: "/camps/puffs.webp", count: 4, size: 384, spare: 1.4 };
let puffs: HTMLImageElement | null = null;

export function preparePuffs() {
  if (puffs) return;
  puffs = new Image();
  puffs.src = PUFFS.file;
  // Unpacks it now instead of in the middle of a scene
  puffs.decode().catch(() => undefined);
}

/** A puff of steam. `kind` picks one of the pictures. */
export function puff(g: Pen, x: number, y: number, r: number, a: number, kind = 0) {
  if (a <= 0 || r <= 0 || !puffs?.complete || !puffs.naturalWidth) return;
  const half = r * PUFFS.spare;
  g.save();
  g.globalAlpha *= clamp(a);
  g.drawImage(puffs, (kind % PUFFS.count) * PUFFS.size, 0, PUFFS.size, PUFFS.size, x - half, y - half, half * 2, half * 2);
  g.restore();
}
