import { glow, H, into, inOut, label, lerp, model, out, page, rnd, seg, settle, shade, TAU, W, type Cast, type Pen } from "./kit";

/* ---------- Cloud Forge: uploading you ---------- */

const CELL = 26;
const COLS = 15;
const ROWS = 33;
/** The size of the pixels that the map breaks into */
export const BIT = 19.5;
const BIT_COLS = Math.ceil(W / BIT);
const BIT_ROWS = Math.ceil(H / BIT);
const DARK = "#04141c";
/** The colours of the forest, in case the page itself can't be turned into pixels */
const PIECES = ["#1f6b52", "#236f56", "#1b6350", "#23755a", "#1f6b52", "#267a5b", "#1a5f4d", "#216e55", "#2a8560", "#1d6650", "#23755a", "#b98a58"];
const CODE = "Consolas, ui-monospace, monospace";

/** Goes over the squares that the screen comes apart into. */
function cells(visit: (col: number, row: number, x: number, y: number, height: number) => void) {
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) visit(q, r, q * CELL, r * CELL, Math.min(CELL, H - r * CELL));
}

function rain(g: Pen, t: number, way: 1 | -1, a: number, color: string) {
  if (a <= 0) return;
  g.save();
  g.font = `700 17px ${CODE}`;
  g.textAlign = "center";
  for (let q = 0; q < 26; q++) {
    const head = ((t * (420 + 520 * rnd(q)) + rnd(q, 1) * 1400) % 1300) - 200;
    for (let i = 0; i < 17; i++) {
      const y = way > 0 ? head - i * 19 : H - head + i * 19;
      if (y < -20 || y > H + 20) continue;
      g.globalAlpha = a * (1 - i / 17);
      g.fillStyle = i === 0 ? "#ffffff" : color;
      g.fillText(rnd(q * 31 + Math.floor(y / 19) + Math.floor(t * 14 + i), 4) > 0.5 ? "1" : "0", q * 15.4 + 4, y);
    }
  }
  g.restore();
}

export function cloud(g: Pen, c: Cast, t: number, clock: number) {
  const CY = 238;
  const up = seg(t, 0.35, 1.75);
  const down = seg(t, 2.15, 3.15);
  shade(g, DARK, 1);
  rain(g, clock, -1, seg(t, 0.3, 0.8) * (1 - seg(t, 1.95, 2.2)), "#ffae5c");
  rain(g, clock, 1, seg(t, 2.05, 2.3) * (1 - seg(t, 2.8, 3.2)), "#8fd8ff");
  // The map comes apart from the bottom. Every bit of it turns into a pixel as it is torn off, and is pulled up into the cloud.
  if (t < 1.75) {
    const getStart = (q: number, r: number) => (1 - r / BIT_ROWS) * 0.55 + rnd(q + r * BIT_COLS) * 0.15;
    g.beginPath();
    for (let q = 0; q < BIT_COLS; q++) {
      for (let r = 0; r < BIT_ROWS; r++) {
        const first = r;
        while (r < BIT_ROWS && up * 1.45 <= getStart(q, r)) r++;
        if (r > first) g.rect(q * BIT, first * BIT, BIT + 0.6, (r - first) * BIT + 0.6);
      }
    }
    page(g, 1, W / 2, H / 2, true);
    for (let r = 0; r < BIT_ROWS; r++) {
      for (let q = 0; q < BIT_COLS; q++) {
        const i = q + r * BIT_COLS;
        const k = seg(up * 1.45, getStart(q, r), getStart(q, r) + 0.42);
        if (k <= 0 || k >= 1) continue;
        const e = into(k);
        const size = BIT * (1 - 0.6 * e);
        g.globalAlpha = 1 - e * 0.4;
        g.fillStyle = c.colors?.[i] ?? PIECES[Math.floor(rnd(i, 9) * PIECES.length)];
        g.fillRect(lerp((q + 0.5) * BIT, 195, e) - size / 2, lerp((r + 0.5) * BIT, CY, e) - size / 2, size, size);
      }
    }
    g.globalAlpha = 1;
  }
  g.save();
  g.font = `700 20px ${CODE}`;
  g.textAlign = "center";
  for (let i = 0; i < 150; i++) {
    const born = 0.55 + rnd(i) * 1.1;
    const a = seg(t, born, born + 0.5);
    if (a <= 0 || a >= 1) continue;
    const e = into(a);
    g.globalAlpha = 1 - e * 0.3;
    g.fillStyle = i % 3 ? "#ffd3a1" : "#ffffff";
    g.fillText(i % 2 ? "1" : "0", lerp(rnd(i, 1) * W, 195, e) + Math.sin(a * 7 + i) * 16 * (1 - e), lerp(H * (0.45 + 0.6 * rnd(i, 2)), CY + 20, e));
  }
  g.restore();
  // Bits fall into place, and every one of them opens a piece of the question.
  if (t > 2) {
    const land = (q: number, r: number) => {
      const start = (r / ROWS) * 0.62 + rnd(q * 7 + r * 3) * 0.2;
      return out(seg(down, start, start + 0.18));
    };
    if (down >= 1) page(g);
    else {
      g.beginPath();
      cells((q, r, x, y, h) => {
        const s = land(q, r);
        if (s > 0) g.rect(x + (CELL * (1 - s)) / 2, y + (h * (1 - s)) / 2, CELL * s + 0.6, h * s + 0.6);
      });
      page(g, 1, W / 2, H / 2, true);
    }
    cells((q, r, x, y) => {
      const k = land(q, r);
      if (k <= 0 || k >= 1) return;
      g.globalAlpha = 1 - k;
      g.fillStyle = (q + r) % 3 ? "#8fd8ff" : "#ffffff";
      g.fillRect(x + CELL * 0.15, y + CELL * 0.15 - 46 * (1 - k), CELL * 0.7, CELL * 0.7);
    });
    g.globalAlpha = 1;
  }
  const pulse = up > 0 && up < 1 ? Math.sin(clock * 24) * 0.035 : 0;
  const [x, y, s] = [195, CY, 176 + 74 * inOut(up)];
  const burst = seg(t, 1.8, 2.2);
  glow(g, x, y, 150 + 170 * up, "#ff9f43", (0.3 + 0.55 * up) * (1 - seg(t, 2.2, 2.7)));
  if (burst > 0 && burst < 1) {
    g.save();
    g.globalAlpha = 1 - burst;
    g.strokeStyle = "#ffd3a1";
    g.lineWidth = 7 * (1 - burst);
    g.beginPath();
    g.ellipse(195, CY, 90 + 340 * out(burst), 60 + 300 * out(burst), 0, 0, TAU);
    g.stroke();
    g.restore();
  }
  const swell = 0.14 * Math.sin(burst * Math.PI);
  const pose = { sx: 1 + pulse + swell, sy: 1 - pulse + swell, spin: 360 * inOut(seg(t, 1.75, 2.5)), tip: -6 * up * (1 - burst) };
  if (t < 2.5) model(g, c, x, y, s, pose);
  else settle(g, c, t, 2.5, 3.2, [195, CY, 250], pose);

  const show = seg(t, 0.45, 0.6) * (1 - seg(t, 1.95, 2.1));
  if (show <= 0) return;
  label(g, up < 1 ? "Uploading you" : "Uploaded", 195, 404, 25, "#ffffff", show);
  g.save();
  g.globalAlpha = show;
  for (const [width, color] of [[200, "rgba(255,255,255,.18)"], [Math.max(14, 200 * up), "#ffae5c"]] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(95, 430, width, 14, 7);
    g.fill();
  }
  g.restore();
  // Without a shadow, because it is another number in almost every frame
  g.save();
  g.globalAlpha = show;
  g.font = "700 19px Fredoka, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffd3a1";
  g.fillText(`${Math.round(up * 100)}%`, 195, 466);
  g.restore();
}
