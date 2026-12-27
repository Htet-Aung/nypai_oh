import { back, clamp, glow, H, HOME, inOut, lerp, model, out, page, rnd, seg, shade, shake, sign, TAU, W, type Cast, type Pen } from "./kit";

/* ---------- Pathfinder: X marks the spot ---------- */

type P2 = [x: number, y: number];
const PAPER = { w: 1000, h: 1500 };
const SPOT: P2 = [690, 330];
/** The way over the map, from the start to the X */
const STOPS: P2[] = [[230, 1230], [330, 1120], [250, 980], [420, 890], [640, 960], [770, 830], [650, 690], [420, 660], [330, 520], [470, 400], SPOT];
const INK = "#5b3416";

/** A smooth line through all stops */
const WAY: P2[] = STOPS.slice(0, -1).flatMap((b, i) => {
  const [a, c, d] = [STOPS[Math.max(0, i - 1)], STOPS[i + 1], STOPS[Math.min(STOPS.length - 1, i + 2)]];
  return Array.from({ length: 24 }, (_, s): P2 => {
    const t = s / 24;
    const mix = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    return [mix(0), mix(1)];
  });
});

/** Starts and stops gently, with an even walk in between */
const ease = (k: number) => (k < 0.2 ? (k * k) / 0.32 : k > 0.8 ? 1 - ((1 - k) * (1 - k)) / 0.32 : (k - 0.1) / 0.8);
const SHARP = 1.25;
let paper: HTMLCanvasElement | null = null;

/** An old parchment map, inked by hand */
export function getPaper(): HTMLCanvasElement {
  if (paper) return paper;
  paper = document.createElement("canvas");
  paper.width = PAPER.w * SHARP;
  paper.height = PAPER.h * SHARP;
  const g = paper.getContext("2d")!;
  g.scale(SHARP, SHARP);
  const base = g.createRadialGradient(500, 700, 100, 500, 750, 950);
  base.addColorStop(0, "#f0d9a4");
  base.addColorStop(0.6, "#dfbd7e");
  base.addColorStop(1, "#a8763a");
  g.fillStyle = base;
  g.fillRect(0, 0, PAPER.w, PAPER.h);
  for (let i = 0; i < 260; i++) {
    const [x, y, r] = [rnd(i) * PAPER.w, rnd(i, 1) * PAPER.h, 20 + rnd(i, 2) * 90];
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd(i, 3) > 0.5 ? "120,76,28" : "255,240,200";
    f.addColorStop(0, `rgba(${tone},.10)`);
    f.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(90,52,20,${0.04 + rnd(i, 4) * 0.1})`;
    g.fillRect(rnd(i, 5) * PAPER.w, rnd(i, 6) * PAPER.h, 1 + rnd(i, 7) * 5, 1);
  }
  // Folds
  for (const [x, y, w, h] of [[333, 0, 14, PAPER.h], [667, 0, 14, PAPER.h], [0, 500, PAPER.w, 14], [0, 1000, PAPER.w, 14]]) {
    const f = w < h ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
    f.addColorStop(0, "rgba(90,52,20,0)");
    f.addColorStop(0.5, "rgba(90,52,20,.28)");
    f.addColorStop(0.55, "rgba(255,244,210,.4)");
    f.addColorStop(1, "rgba(255,244,210,0)");
    g.fillStyle = f;
    g.fillRect(x, y, w, h);
  }
  g.strokeStyle = INK;
  g.lineCap = "round";
  g.lineJoin = "round";
  const isFree = (x: number, y: number, gap: number) => WAY.every(([a, b]) => Math.hypot(a - x, b - y) > gap);
  const line = (points: P2[], width: number, alpha = 0.8) => {
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
  };
  // A river, drawn as two banks
  for (const side of [-1, 1]) line(Array.from({ length: 60 }, (_, i): P2 => [i * 18 - 20, 770 + Math.sin(i * 0.32) * 42 + i * 2.4 + side * 15]), 3, 0.55);
  for (let i = 0; i < 9; i++) {
    const [x, y] = [[120, 330], [190, 290], [260, 340], [850, 1120], [920, 1080], [780, 1160], [120, 720], [890, 560], [830, 600]][i];
    const s = 44 + rnd(i, 9) * 22;
    line([[x - s, y + s], [x - 4, y - s * 0.5], [x + s, y + s]], 4);
    for (let k = 1; k < 5; k++) line([[x + k * s * 0.17, y - s * 0.4 + k * s * 0.24], [x + k * s * 0.1, y + s * 0.2 + k * s * 0.16]], 2, 0.55);
  }
  for (let i = 0, k = 0; k < 110 && i < 900; i++) {
    const [x, y] = [rnd(i, 11) * PAPER.w, rnd(i, 12) * PAPER.h];
    if (!isFree(x, y, 58) || Math.abs(y - 800) < 75) continue;
    k++;
    const s = 13 + rnd(i, 13) * 8;
    line([[x, y + s * 1.5], [x, y + s]], 3);
    line([[x - s, y + s], [x, y - s], [x + s, y + s], [x - s, y + s]], 2.8);
    line([[x + s * 0.2, y + s * 0.7], [x + s * 0.5, y + s * 0.7]], 2, 0.5);
  }
  // Camps along the way
  for (const [x, y] of [[180, 1060], [540, 850], [840, 760], [280, 620]]) {
    line([[x - 32, y + 26], [x, y - 26], [x + 32, y + 26], [x - 32, y + 26]], 4);
    line([[x - 9, y + 26], [x, y - 2], [x + 9, y + 26]], 3);
    line([[x, y - 26], [x, y - 44], [x + 17, y - 37], [x, y - 31]], 3);
  }
  // Dark, worn borders
  g.globalAlpha = 1;
  for (let i = 0; i < 170; i++) {
    const edge = i % 4;
    const along = rnd(i, 21);
    const [x, y] = [edge < 2 ? along * PAPER.w : edge === 2 ? 0 : PAPER.w, edge >= 2 ? along * PAPER.h : edge ? PAPER.h : 0];
    const r = 40 + rnd(i, 22) * 80;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, "rgba(64,32,10,.5)");
    f.addColorStop(1, "rgba(64,32,10,0)");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return paper;
}

/** One stroke of a wet brush */
function brush(g: Pen, from: P2, to: P2, k: number) {
  if (k <= 0) return;
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / length, dx / length];
  const edge = (side: 1 | -1, i: number): P2 => {
    const s = (i / 26) * k;
    const wide = side * (15 * Math.min(1, 0.45 + s * 6) * (1 - 0.35 * s) + (rnd(i, side + 40) - 0.5) * 1.8);
    return [from[0] + dx * s + nx * (wide + Math.sin(s * 3) * 9), from[1] + dy * s + ny * (wide + Math.sin(s * 3) * 9)];
  };
  g.fillStyle = "#c4161c";
  g.beginPath();
  for (let i = 0; i <= 26; i++) g.lineTo(...edge(1, i));
  for (let i = 26; i >= 0; i--) g.lineTo(...edge(-1, i));
  g.closePath();
  g.fill();
  // Dry streaks from the hairs
  g.strokeStyle = "rgba(120,6,12,.28)";
  g.lineWidth = 1;
  for (let h = 0; h < 4; h++) {
    g.beginPath();
    for (let i = 2; i <= 22; i++) {
      const [a, b] = [edge(1, i), edge(-1, i)];
      g.lineTo(lerp(a[0], b[0], 0.2 + h * 0.2), lerp(a[1], b[1], 0.2 + h * 0.2));
    }
    g.stroke();
  }
}

/** The edge of the fire, which eats its way out unevenly */
function burnt(g: Pen, r: number, extra: number) {
  g.beginPath();
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * TAU;
    const bite = 0.12 * Math.sin(a * 3 + 1 + r * 0.012) + 0.075 * Math.sin(a * 7 - r * 0.03) + 0.04 * Math.sin(a * 13 + r * 0.05) + 0.02 * Math.sin(a * 29);
    const reach = Math.max(0, r * (1 + bite) + extra * (1 + 0.35 * Math.sin(a * 5 + 2)));
    g.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
  }
  g.closePath();
  g.fill();
}

export function compass(g: Pen, c: Cast, t: number, clock: number) {
  const unroll = inOut(seg(t, 0.35, 0.85));
  const walk = ease(seg(t, 0.8, 2.95));
  const mark = [seg(t, 2.95, 3.08), seg(t, 3.15, 3.28)];
  const dive = seg(t, 4.3, 5);
  const burn = seg(t, 3.4, 4.45);
  const isDone = dive >= 1;

  if (unroll < 1) shade(g, "#1c1206", 1);
  if (isDone) page(g);
  else if (unroll > 0) {
    // The camera follows the line, steps back for the X, and then falls into it.
    const head = walk * (WAY.length - 1);
    const [i, f] = [Math.min(WAY.length - 2, Math.floor(head)), head % 1];
    const tip: P2 = walk >= 1 ? SPOT : [lerp(WAY[i][0], WAY[i + 1][0], f), lerp(WAY[i][1], WAY[i + 1][1], f)];
    const [cx, cy] = [clamp(tip[0], 190, 810), clamp(tip[1], 330, 1170)];
    const near = inOut(seg(t, 2.8, 3.15));
    const zoom = lerp(1.15, 1.35, Math.sin(walk * Math.PI)) * (1 - 0.1 * Math.sin(near * Math.PI)) * Math.exp(dive ** 1.6 * 1.95);
    const lean = (1 - walk) * -0.12 + Math.sin(walk * 5) * 0.05 + dive * dive * 0.5;
    const thump = Math.max(...mark.map((m, n) => (m > 0 ? 1 - seg(t, [3.08, 3.28][n], [3.23, 3.46][n]) : 0)));
    g.save();
    g.beginPath();
    g.rect(0, H / 2 - (H / 2) * unroll, W, H * unroll);
    g.clip();
    shake(g, t, 8 * thump * (mark[0] >= 1 ? 1 : 0));
    g.translate(W / 2, H / 2 - 20 * (1 - near));
    g.rotate(lean);
    g.scale(zoom, zoom);
    g.translate(-lerp(cx, SPOT[0], near), -lerp(cy, SPOT[1], near));
    g.fillStyle = "#2a1808";
    g.fillRect(-900, -900, 2800, 3300);
    g.drawImage(getPaper(), 0, 0, PAPER.w, PAPER.h);
    // Footsteps would be too small, so the way is a bold dashed line.
    g.strokeStyle = "#8d2b14";
    g.lineWidth = 8;
    g.lineCap = "round";
    g.setLineDash([15, 19]);
    g.beginPath();
    for (let k = 0; k <= i; k++) g.lineTo(...WAY[k]);
    g.lineTo(...tip);
    g.stroke();
    g.setLineDash([]);
    g.save();
    g.translate(...SPOT);
    if (mark[0] > 0) glow(g, 0, 0, 170, "#ff5a3c", 0.32 * mark[1]);
    brush(g, [-62, -66], [62, 64], out(mark[0]));
    brush(g, [64, -62], [-60, 68], out(mark[1]));
    for (let k = 0; k < 16; k++) {
      const a = out(seg(t, 3.23, 3.43));
      if (a <= 0) break;
      const [way, far] = [rnd(k, 60) * TAU, 60 + rnd(k, 61) * 60];
      g.fillStyle = "#c4161c";
      g.beginPath();
      g.arc(Math.cos(way) * far * a, Math.sin(way) * far * a, 2 + rnd(k, 62) * 4, 0, TAU);
      g.fill();
    }
    // The X catches fire, and the paper burns away from the middle.
    if (burn > 0) {
      const hole = 70 * out(seg(burn, 0.12, 1)) * seg(burn, 0.12, 0.3) + 46 * dive;
      // The edge stays about as thick on the screen while the player falls in.
      const thin = (1.2 / zoom) ** 0.7;
      const heat = seg(burn, 0, 0.15);
      for (const [wide, alpha] of [[34, 0.07], [30, 0.08], [26, 0.1], [22, 0.12], [18, 0.15], [14, 0.2], [10, 0.4]]) {
        g.fillStyle = `rgba(66,30,10,${alpha * heat})`;
        burnt(g, hole, wide * thin * (0.4 + 0.6 * heat));
      }
      g.fillStyle = "#2a130a";
      burnt(g, hole, 6 * thin * heat);
      const flicker = 0.8 + 0.2 * Math.sin(t * 31);
      glow(g, 0, 0, hole * 1.7 + 24, "#ff8a2a", 0.45 * flicker * heat * (1 - dive));
      g.fillStyle = "#f2643c";
      burnt(g, hole, 3.4 * thin * heat);
      g.fillStyle = "#ffc648";
      burnt(g, hole, 1.7 * thin * heat * (0.7 + 0.3 * flicker));
      // Glowing scraps of paper float up from the edge.
      for (let k = 0; k < 26; k++) {
        const age = t - 3.45 - rnd(k, 90) * 0.95;
        const life = 0.5 + rnd(k, 91) * 0.5;
        if (age < 0 || age > life) continue;
        const way = rnd(k, 92) * TAU;
        const from = hole * 0.95;
        g.fillStyle = k % 3 ? "#ff9f43" : "#ffd764";
        g.beginPath();
        g.arc(Math.cos(way) * from + Math.sin(age * 9 + k) * 5, Math.sin(way) * from - age * 95, (1.4 + rnd(k, 93) * 2.2) * (1 - age / life) * thin, 0, TAU);
        g.fill();
      }
      g.beginPath();
      burnt(g, Math.max(0.01, hole), 0);
      g.clip();
      // Straight and in its own size again
      g.rotate(-lean);
      g.scale(1 / zoom, 1 / zoom);
      g.translate(-W / 2, -H / 2);
      page(g, 0.8 + 0.2 * out(dive));
    }
    g.restore();
    g.restore();
    // The two rolled ends of the map
    if (unroll < 1) {
      for (const side of [-1, 1]) {
        const y = H / 2 + side * (H / 2) * unroll;
        const f = g.createLinearGradient(0, y - 24, 0, y + 24);
        f.addColorStop(0, "#8a5a26");
        f.addColorStop(0.35, "#f4dfae");
        f.addColorStop(1, "#6d4218");
        g.fillStyle = f;
        g.fillRect(-10, y - 24, W + 20, 48);
      }
    }
  }
  // The compass moves aside and keeps pointing at the X.
  const aside = inOut(seg(t, 0.5, 0.95));
  const [x, y, s] = [195, 400, 240];
  const leave = seg(t, 3.3, 3.6);
  const search = 1080 * inOut(seg(t, 0.15, 1.1)) + 40 * Math.sin(t * 7) * (1 - seg(t, 2.6, 2.95)) * seg(t, 0.9, 1.1) + 24 * aside;
  if (leave < 1) model(g, c, lerp(x, 306, aside), lerp(y, 706, aside) + 240 * leave ** 2, lerp(s, 150, aside), { partRoll: search, tip: -16 * aside + Math.sin(clock * 5) * 7, spin: Math.cos(clock * 4) * 12 });
  sign(g, "X marks the spot", 120, "#ffcf3f", seg(t, 3.25, 3.35) * (1 - seg(t, 3.75, 3.9)));
  if (t > 4.7) {
    const k = seg(t, 4.7, 5.3);
    model(g, c, HOME.x, HOME.y, HOME.size * Math.max(0.01, back(k)), { partRoll: 540 * (1 - out(k)) });
  }
}
