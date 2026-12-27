import { back, glow, H, HOME, into, inOut, lerp, model, out, page, rnd, seg, shade, shake, sign, TAU, W, type Cast, type Pen } from "./kit";

/* ---------- FinTech Bank: blockchain ---------- */

/** How many blocks there are, and when each of them hits the ground */
export const N = 5;
export const dropAt = (i: number) => 0.72 + i * 0.3;

type P2 = [x: number, y: number];

/** A cube turned around its upright axis, seen a little from above. */
function block(g: Pen, x: number, y: number, s: number, turn: number, isGold: boolean, tip: number, i: number, face?: (g: Pen, s: number) => void) {
  const d = s / 2;
  const pt = (px: number, py: number, pz: number): P2 => {
    const X = px * Math.cos(turn) + pz * Math.sin(turn);
    const Z = pz * Math.cos(turn) - px * Math.sin(turn);
    const Y = py * Math.cos(tip) + Z * Math.sin(tip);
    const depth = Z * Math.cos(tip) - py * Math.sin(tip);
    const k = 1000 / (1000 - depth + d);
    return [x + X * k, y + Y * k];
  };
  const quad = (p: P2[], from: string, to: string) => {
    // Turned away from the player
    if ((p[1][0] - p[0][0]) * (p[2][1] - p[1][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[1][0]) <= 0) return false;
    const f = g.createLinearGradient(p[0][0], p[0][1], p[2][0], p[2][1]);
    f.addColorStop(0, from);
    f.addColorStop(1, to);
    g.fillStyle = f;
    g.beginPath();
    p.forEach(([a, b], n) => (n ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fill();
    g.strokeStyle = isGold ? "#fff0b0" : "#8fb0ff";
    g.lineWidth = Math.max(1.6, s * 0.018);
    g.lineJoin = "round";
    g.stroke();
    return true;
  };
  const [light, mid] = isGold ? ["#fff3b5", "#ffd75c"] : ["#a9c0ff", "#6d8cf5"];
  const [low, deep] = isGold ? ["#d9920a", "#a35f00"] : ["#2b44ac", "#16246b"];
  const [face0, face1] = isGold ? ["#ffdf70", "#f0a51e"] : ["#4f6fe8", "#2940a8"];
  g.save();
  quad([pt(-d, -d, -d), pt(d, -d, -d), pt(d, -d, d), pt(-d, -d, d)], light, mid);
  quad([pt(-d, -d, -d), pt(-d, -d, d), pt(-d, d, d), pt(-d, d, -d)], low, deep);
  quad([pt(d, -d, d), pt(d, -d, -d), pt(d, d, -d), pt(d, d, d)], low, deep);
  quad([pt(d, -d, -d), pt(-d, -d, -d), pt(-d, d, -d), pt(d, d, -d)], face0, face1);
  const q = [pt(-d, -d, d), pt(d, -d, d), pt(d, d, d), pt(-d, d, d)];
  if (quad(q, face0, face1)) {
    g.transform((q[1][0] - q[0][0]) / s, (q[1][1] - q[0][1]) / s, (q[3][0] - q[0][0]) / s, (q[3][1] - q[0][1]) / s, q[0][0], q[0][1]);
    if (face) face(g, s);
    else {
      const ink = isGold ? "#5a3400" : "#ffffff";
      g.fillStyle = ink;
      g.strokeStyle = ink;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.textAlign = "center";
      g.font = `700 ${s * 0.16}px Fredoka, sans-serif`;
      g.fillText(`Block ${i + 1}`, s / 2, s * 0.27);
      g.font = `700 ${s * 0.115}px Consolas, monospace`;
      g.fillText("0x" + Math.floor(rnd(i, 8) * 0xffffff).toString(16).padStart(6, "0"), s / 2, s * 0.86);
      g.beginPath();
      if (isGold) {
        g.lineWidth = s * 0.07;
        g.moveTo(s * 0.34, s * 0.53);
        g.lineTo(s * 0.46, s * 0.65);
        g.lineTo(s * 0.68, s * 0.4);
      } else {
        g.lineWidth = s * 0.045;
        g.roundRect(s * 0.36, s * 0.5, s * 0.28, s * 0.19, s * 0.03);
        g.moveTo(s * 0.41, s * 0.49);
        g.arc(s / 2, s * 0.48, s * 0.09, Math.PI, 0);
      }
      g.stroke();
    }
  }
  g.restore();
}

function chain(g: Pen, x0: number, y0: number, x1: number, y1: number, k: number, isGold: boolean) {
  const n = 4;
  const len = Math.hypot(x1 - x0, y1 - y0) / n;
  for (let i = 0; i < n * k; i++) {
    g.save();
    g.translate(lerp(x0, x1, (i + 0.5) / n), lerp(y0, y1, (i + 0.5) / n));
    g.rotate(Math.atan2(y1 - y0, x1 - x0));
    g.lineCap = "round";
    for (const [w, color] of [[8, "#101a4a"], [4.6, isGold ? "#ffcf3f" : "#b9c9ff"]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      if (i % 2) {
        g.moveTo(-len * 0.62, 0);
        g.lineTo(len * 0.62, 0);
      } else g.ellipse(0, 0, len * 0.72, 9, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }
}

export function coins(g: Pen, c: Cast, t: number, clock: number) {
  const SIZE = 118;
  const STEP = 178;
  const TIP = 0.42;
  const spot = (i: number): P2 => [195 + (i % 2 ? 78 : -78), 470 + i * STEP];
  const isGold = (i: number) => t > 2.12 + i * 0.09;
  const zoom = inOut(seg(t, 2.6, 3.15));

  shade(g, "#070d2c", 1);
  g.save();
  g.globalAlpha = seg(t, 0.15, 0.5);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0a1240");
  bg.addColorStop(1, "#050922");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(110,140,255,.17)";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = -8; i <= 8; i++) {
    g.moveTo(195 + i * 26, 300);
    g.lineTo(195 + i * 130, H);
  }
  for (let i = 0; i < 12; i++) {
    const y = 300 + 544 * ((i + ((clock * 2) % 1)) / 12) ** 2;
    g.moveTo(0, y);
    g.lineTo(W, y);
  }
  g.stroke();
  g.restore();

  // The coins are flipped high, land on the floor, and the first block comes down over them.
  if (t < dropAt(0) - 0.012) {
    const [x, y, s] = [195, 330, 190];
    const pay = seg(t, 0.4, 0.62);
    model(g, c, lerp(x, spot(0)[0], pay), lerp(y, 492, pay ** 2), s * (1 - 0.68 * pay), { partUp: 26 * Math.sin(seg(t, 0.08, 0.44) * Math.PI), partSpin: 720 * inOut(seg(t, 0.08, 0.5)) });
  }

  // The camera follows the chain as every new block slams on.
  let cam = 0;
  let thump = 0;
  for (let i = 0; i < N; i++) {
    if (i) cam += STEP * inOut(seg(t, dropAt(i) - 0.12, dropAt(i) + 0.16));
    if (t > dropAt(i)) thump = Math.max(thump, 1 - seg(t, dropAt(i), dropAt(i) + 0.2));
  }
  const last = spot(N - 1);
  g.save();
  shake(g, t, 5 * thump);
  g.save();
  g.globalAlpha = 1 - seg(zoom, 0, 0.5);
  g.translate(195, 470);
  g.scale(1 + zoom * 2.4, 1 + zoom * 2.4);
  g.translate(-195 - zoom * (last[0] - 195), -470 - zoom * (last[1] - cam - 470));
  for (let i = 1; i < N; i++) {
    const [a, b] = [spot(i - 1), spot(i)];
    const way = Math.sign(b[0] - a[0]);
    chain(g, a[0] + way * 46, a[1] - cam + 58, b[0] - way * 40, b[1] - cam - 66, seg(t, dropAt(i), dropAt(i) + 0.14), isGold(i));
  }
  for (let i = 0; i < N; i++) {
    const a = seg(t, dropAt(i) - 0.26, dropAt(i));
    if (a <= 0 || (i === N - 1 && t > 2.6)) continue;
    const [x, y] = spot(i);
    const squash = Math.sin(seg(t, dropAt(i), dropAt(i) + 0.22) * Math.PI) * 0.12;
    if (isGold(i)) glow(g, x, y - cam, 140, "#ffcf3f", 0.5);
    g.save();
    g.translate(x, y - cam + 59);
    g.scale(1 + squash, 1 - squash);
    block(g, 0, -59 - (1 - into(a)) * 620, SIZE, (i % 2 ? -0.5 : 0.5) + (1 - a) * 3.4, isGold(i), TIP, i);
    g.restore();
    const w = seg(t, dropAt(i), dropAt(i) + 0.4);
    if (w <= 0 || w >= 1) continue;
    g.save();
    g.globalAlpha = 1 - w;
    g.strokeStyle = "#ffe08a";
    g.lineWidth = 6 * (1 - w);
    g.beginPath();
    g.ellipse(x, y - cam + 62, 60 + 130 * out(w), 18 + 38 * out(w), 0, 0, TAU);
    g.stroke();
    g.restore();
    for (let j = 0; j < 12; j++) glow(g, x + (rnd(j, i) - 0.5) * 300 * out(w), y - cam + 55 - 90 * rnd(j, i + 9) * Math.sin(w * Math.PI), 13, "#ffcf3f", 1 - w);
  }
  g.restore();
  // The last block turns to the player, and the question is inside it.
  if (zoom >= 1) page(g);
  else if (t > 2.6) {
    g.save();
    g.translate(lerp(last[0], 195, zoom), lerp(last[1] - cam, H / 2, zoom));
    g.scale(1, lerp(1, H / W, zoom));
    // The front comes closer than the middle, which would make it too big at the end.
    block(g, 0, 0, lerp(SIZE, W, zoom), 0.5 * (1 - zoom), true, TIP * (1 - zoom), N - 1, (pen, s) => {
      pen.globalAlpha = seg(zoom, 0.02, 0.4);
      pen.beginPath();
      pen.rect(0, 0, s, s);
      pen.clip();
      pen.scale(s / W, s / H);
      page(pen);
    });
    g.restore();
  }
  g.restore();
  sign(g, "Chain verified", 130, "#ffe08a", seg(t, 2.15, 2.25) * (1 - seg(t, 2.55, 2.7)));
  // They drop back in from above once the question fills the screen.
  if (t > 3.08) {
    const k = seg(t, 3.08, 3.5);
    model(g, c, HOME.x, lerp(-90, HOME.y, back(k)), HOME.size, { partSpin: 360 * out(k), partUp: 14 * Math.sin(k * Math.PI) });
  }
}
