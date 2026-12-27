import { back, clamp, glow, H, into, inOut, lerp, out, page, picture, rnd, seg, settle, shade, TAU, W, type Cast, type Pen } from "./kit";

/* ---------- AI Lab: neural network ---------- */

interface Node {
  x: number;
  y: number;
  z: number;
  /** When it wakes up, in seconds after the robot */
  at: number;
  from: number;
  links: number[];
}
const nodes: Node[] = [];

function getNetwork(): Node[] {
  if (nodes.length) return nodes;
  nodes.push({ x: 0, y: 0, z: 0, at: 0, from: -1, links: [] });
  for (let k = 0; nodes.length < 74 && k < 4000; k++) {
    const p = { x: (rnd(k, 1) - 0.5) * 520, y: (rnd(k, 2) - 0.5) * 980, z: (rnd(k, 3) - 0.5) * 420 };
    if (nodes.every((n) => Math.hypot(n.x - p.x, n.y - p.y, (n.z - p.z) * 0.6) > 70)) nodes.push({ ...p, at: 9, from: -1, links: [] });
  }
  const far = (a: Node, b: Node) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  nodes.forEach((n, i) => {
    const near = nodes.map((_, j) => j).filter((j) => j !== i).sort((a, b) => far(n, nodes[a]) - far(n, nodes[b]));
    for (const j of near.slice(0, i ? 3 : 8)) {
      if (!n.links.includes(j)) n.links.push(j);
      if (!nodes[j].links.includes(i)) nodes[j].links.push(i);
    }
  });
  const left = new Set(nodes.keys());
  while (left.size) {
    const i = [...left].sort((a, b) => nodes[a].at - nodes[b].at)[0];
    left.delete(i);
    for (const j of nodes[i].links) {
      const at = nodes[i].at + far(nodes[i], nodes[j]) / 620;
      if (at < nodes[j].at) Object.assign(nodes[j], { at, from: i });
    }
  }
  return nodes;
}

const ROUTES = ["#ffcf3f", "#ff6b8b", "#36dd9c", "#a493ff"];

export function robot(g: Pen, c: Cast, t: number, clock: number) {
  const net = getNetwork();
  const CY = 390;
  const START = 0.5;
  const dive = into(seg(t, 2.35, 3.05));
  const turn = Math.sin(clock * 0.9) * 0.4 + clock * 0.12;
  const open = seg(t, 2.65, 3.15);
  const fade = 1 - seg(t, 2.85, 3.1);
  shade(g, "#04122a", 1);
  g.save();
  g.globalAlpha = seg(t, 0.15, 0.5);
  const bg = g.createRadialGradient(195, CY, 0, 195, CY, 560);
  bg.addColorStop(0, "#0d3a5e");
  bg.addColorStop(1, "#030b1f");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.restore();

  const see = net.map((n) => {
    const x = n.x * Math.cos(turn) + n.z * Math.sin(turn);
    const z = n.z * Math.cos(turn) - n.x * Math.sin(turn);
    const away = 620 - dive * 760 - z;
    const k = away > 12 ? 620 / away : 0;
    return { x: 195 + x * k, y: CY + n.y * k, k };
  });
  const line = (a: { x: number; y: number }, b: { x: number; y: number }, k: number, width: number, color: string, alpha: number) => {
    g.globalAlpha = alpha * fade;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
    g.stroke();
  };
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  // Links grow out of the robot, node by node. Those of the same width are drawn together.
  const links = new Map<number, Path2D>();
  const sparks = new Path2D();
  net.forEach((n, i) =>
    n.links.forEach((j) => {
      if (j < i || !see[i].k || !see[j].k) return;
      const [first, last] = n.at <= net[j].at ? [i, j] : [j, i];
      const k = seg(t - START, net[first].at, net[last].at + 0.06);
      if (k <= 0) return;
      const [a, b] = [see[first], see[last]];
      const width = Math.max(0.5, Math.round(Math.min(6, 1.7 * a.k) * 2) / 2);
      const path = links.get(width) ?? new Path2D();
      links.set(width, path);
      path.moveTo(a.x, a.y);
      path.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
      if (k < 1) return;
      const run = (clock * 1.7 + rnd(i * 9 + j)) % 1;
      const [x, y, r] = [lerp(a.x, b.x, run), lerp(a.y, b.y, run), Math.min(5, 2.1 * a.k)];
      sparks.moveTo(x + r, y);
      sparks.arc(x, y, r, 0, TAU);
    })
  );
  g.globalAlpha = 0.5 * fade;
  g.strokeStyle = "#36d0f0";
  for (const [width, path] of links) {
    g.lineWidth = width;
    g.stroke(path);
  }
  g.globalAlpha = 0.9 * fade;
  g.fillStyle = "#e6fbff";
  g.fill(sparks);
  g.globalCompositeOperation = "source-over";
  // Different trains of thought light up one after another.
  const ends = [...net.keys()].filter((i) => Math.abs(net[i].y) > 270).slice(0, 12);
  ROUTES.forEach((color, r) => {
    const a = seg(t, 1.35 + r * 0.24, 1.75 + r * 0.24);
    if (a <= 0) return;
    for (let e = r; e < ends.length; e += ROUTES.length) {
      const path: number[] = [];
      for (let i = ends[e]; i >= 0; i = net[i].from) path.unshift(i);
      for (let s = 0; s < path.length - 1; s++) {
        const k = clamp(a * (path.length - 1) - s);
        const [p, q] = [see[path[s]], see[path[s + 1]]];
        if (k <= 0 || !p.k || !q.k) continue;
        line(p, q, k, Math.min(18, 11 * p.k), color, 0.3);
        line(p, q, k, Math.min(8, 4.6 * p.k), color, 1);
        if (k >= 1) glow(g, q.x, q.y, 46 * q.k, color, 0.5);
      }
    }
  });
  g.restore();
  net.forEach((n, i) => {
    const k = back(seg(t - START, n.at, n.at + 0.22));
    const p = see[i];
    if (!i || t - START < n.at || k <= 0 || !p.k || fade <= 0) return;
    const r = Math.min(60, 7.5 * p.k * k);
    const ball = picture("node", 6.8, 6.8, 28, (pen) => {
      glow(pen, 3.4, 3.4, 3.4, "#36d0f0", 0.45);
      const f = pen.createRadialGradient(3.05, 3, 0, 3.4, 3.4, 1);
      f.addColorStop(0, "#f2fdff");
      f.addColorStop(0.5, "#4fdcf7");
      f.addColorStop(1, "#1f8fb4");
      pen.fillStyle = f;
      pen.beginPath();
      pen.arc(3.4, 3.4, 1, 0, TAU);
      pen.fill();
    });
    g.globalAlpha = fade;
    g.drawImage(ball, p.x - r * 3.4, p.y - r * 3.4, r * 6.8, r * 6.8);
    g.globalAlpha = 1;
  });
  if (open > 0) {
    const reach = out(open) * 640;
    g.save();
    g.beginPath();
    g.arc(195, CY, reach, 0, TAU);
    g.clip();
    page(g, 0.94 + 0.06 * out(open), 195, CY);
    g.restore();
    g.save();
    g.globalAlpha = 1 - open;
    g.strokeStyle = "#bff4ff";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(195, CY, reach, 0, TAU);
    g.stroke();
    g.restore();
  }
  const [x, y, s] = [195, CY, 176];
  const beat = Math.max(0, Math.sin((t - 0.5) * 15)) * seg(t, 0.5, 0.6) * (1 - seg(t, 2.2, 2.4));
  glow(g, x, y, 170 + 40 * beat, "#36d0f0", (0.5 + 0.3 * beat) * (1 - open));
  settle(g, c, t, 2.65, 3.3, [x, y, s], {
    spin: Math.sin(t * 3) * 26 * seg(t, 0.4, 0.8) * (1 - seg(t, 2, 2.4)) + 360 * inOut(seg(t, 2.35, 3.1)),
    sx: 1 + beat * 0.05,
    sy: 1 + beat * 0.05,
  });
}
