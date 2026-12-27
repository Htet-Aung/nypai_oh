import { glow, H, HOME, inOut, into, lerp, model, out, page, puff, seg, shade, W, type Cast, type Pen } from "@/components/player/entrances/kit";

/* ---------- Launch Pad: blast-off ---------- */

/** The way of the nozzle, in units of 100 pixels from the bottom of the screen. The film was made for it. */
const PATH = { launch: 0.65, start: -2.3, rise: 14, climb: 1.45, power: 1.8 };
const { launch: LAUNCH, climb: CLIMB } = PATH;
/** The map lies in the dark until the smoke covers it. */
const THICKEST = 2.72;
const SIZE = 250;
/** The film goes past the edges by this much, because the picture shakes. */
export const SPARE = 12;
/** From the middle of the rocket to its nozzle, as a part of its size */
const NOZZLE = 0.245;
export const LAND = [4, 4.85];
/** How far the map trembles from the tap on, in pixels */
export const TREMBLE = 2;

/** The nozzle starts far enough under the screen to hide the rocket, and ends above it. */
const getNozzle = (t: number) => PATH.start + PATH.rise * Math.max(0, (t - LAUNCH) / CLIMB) ** PATH.power;
const getLandY = (t: number) => lerp(-110, HOME.y, out(seg(t, LAND[0], LAND[1])));

/** How far the picture is shaken */
export function getShake(t: number): [x: number, y: number] {
  // Goes on from the trembling since the tap (see TREMBLE), and is hardest as the rocket goes by.
  const rumble = TREMBLE + 5 * into(seg(t, 0, 0.9)) + 8 * seg(t, 0.9, 1.2) * (1 - seg(t, 1.6, 2.2));
  const shaking = rumble * (1 - seg(t, 1.9, 2.7)) + 3 * Math.sin(seg(t, LAND[1] - 0.1, LAND[1] + 0.2) * Math.PI);
  return [Math.sin(t * 83) * shaking, Math.cos(t * 97) * shaking];
}

/** A flame of clay, in the style of the camps */
function clayFlame(g: Pen, x: number, y: number, size: number, clock: number, power: number) {
  if (power <= 0) return;
  g.save();
  g.translate(x, y);
  for (const [color, wide, long, beat] of [["#ff6b2c", 1, 1, 0], ["#ffa62b", 0.72, 0.74, 1.7], ["#ffe27a", 0.42, 0.46, 3.1]] as const) {
    const w = size * 0.5 * wide * (1 + 0.08 * Math.sin(clock * 31 + beat));
    const h = size * 1.5 * long * power * (1 + 0.16 * Math.sin(clock * 24 + beat));
    const lean = size * 0.12 * Math.sin(clock * 17 + beat);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-w * 0.55, 0);
    g.bezierCurveTo(-w * 1.25, h * 0.4, -w * 0.45, h * 0.72, lean, h);
    g.bezierCurveTo(w * 0.45, h * 0.72, w * 1.25, h * 0.4, w * 0.55, 0);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** The smoke and the fire are a film that lies over this drawing, under the rocket (see film.ts). */
export function rocket(g: Pen, c: Cast, t: number, clock: number) {
  // The film is a little bigger than the screen, so its flame is too.
  const y = H / 2 + (H / 2 - getNozzle(t) * 100) * (1 + (2 * SPARE) / H) - SIZE * NOZZLE;
  const [shakeX, shakeY] = getShake(t);
  g.save();
  g.translate(W / 2 + shakeX, H / 2 + shakeY);
  // Big enough to hide the edges while it shakes
  const zoom = 1 + 0.06 * (1 - inOut(seg(t, THICKEST, 3.9)));
  g.scale(zoom, zoom);
  g.translate(-W / 2, -H / 2);
  page(g);
  if (t < THICKEST) shade(g, "#1b0d06", 0.4);
  g.restore();

  g.save();
  g.translate(shakeX * 0.5, shakeY * 0.5);
  if (t > LAUNCH && t < LAUNCH + CLIMB) {
    glow(g, 195, y + SIZE * 0.4, 210, "#ff7a1f", 0.4);
    model(g, c, 195 + Math.sin(t * 70) * 2.5, y, SIZE, { spin: -30 + seg(t, LAUNCH, LAUNCH + CLIMB) * 200, tip: -7, sy: 1.04, sx: 0.98 });
  }
  if (t > LAND[0]) {
    const landY = getLandY(t);
    clayFlame(g, HOME.x, landY + HOME.size * NOZZLE - 3, HOME.size * 0.2, clock, seg(t, LAND[0], LAND[0] + 0.1) * (1 - seg(t, LAND[1] - 0.12, LAND[1] + 0.05)));
    // Round puffs roll away over the ground.
    const dust = seg(t, LAND[1] - 0.22, LAND[1] + 0.45);
    for (let i = 0; i < 10 && dust > 0 && dust < 1; i++) {
      const way = (i % 2 ? 1 : -1) * (0.35 + 0.65 * ((i * 7) % 10) / 10);
      puff(g, HOME.x + way * 78 * out(dust), HOME.y + HOME.size * 0.36 - 9 * Math.sin(dust * Math.PI) * ((i % 3) + 1) * 0.6, (6 + (i % 3) * 3) * (0.5 + out(dust)), 0.95 * (1 - dust), i);
    }
    model(g, c, HOME.x, landY, HOME.size, { spin: 360 * out(seg(t, LAND[0], LAND[1])), sy: 1 - 0.13 * Math.sin(seg(t, LAND[1] - 0.05, LAND[1] + 0.2) * Math.PI) });
  }
  g.restore();
}
