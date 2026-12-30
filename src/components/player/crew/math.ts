/* Timing for the animals. Times are in milliseconds. */

export const TAU = Math.PI * 2;
export type Ease = (t: number) => number;

export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const linear: Ease = (t) => t;
export const smooth: Ease = (t) => t * t * (3 - 2 * t);
export const easeOut: Ease = (t) => 1 - (1 - t) ** 3;
export const easeIn: Ease = (t) => t ** 3;
/** Goes a little too far and comes back */
export const backOut: Ease = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/** From 0 at `a` to 1 at `b` */
export const part = (t: number, a: number, b: number, ease: Ease = smooth) => ease(clamp((t - a) / (b - a)));
/** Up to `height` and down again between `a` and `b` */
export const arc = (t: number, a: number, b: number, height: number) => {
  const k = clamp((t - a) / (b - a));
  return 4 * height * k * (1 - k);
};
export const bump = (t: number, a: number, b: number) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
/** The same random numbers every time */
export const random = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A picture that is painted once and then reused, because phones are slow at gradients and shadows. */
export function paint(size: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) draw(g);
  // The phone can take the memory of its drawings back, and then it is empty.
  if (g) canvas.addEventListener("contextrestored", () => draw(g));
  return canvas;
}
const once = new Map<string, HTMLCanvasElement>();
export function painted(key: string, size: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let picture = once.get(key);
  if (!picture) once.set(key, (picture = paint(size, draw)));
  return picture;
}
