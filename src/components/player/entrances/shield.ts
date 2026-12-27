import { back, glow, H, HOME, into, inOut, label, lerp, model, out, page, picture, puff, rnd, seg, shade, shake, sign, TAU, W, type Cast, type Pen } from "./kit";

/* ---------- Cyber Vault: lockdown ---------- */

let doorShield: HTMLCanvasElement | null = null;

const CY = 400;
const mid = W / 2;

function box(g: Pen, x: number, y: number, w: number, h: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function dot(g: Pen, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** The parts of a door that never change */
function paintDoor(g: Pen, side: 1 | -1) {
  const isLeft = side < 0;
  const steel = g.createLinearGradient(isLeft ? 0 : W, 0, mid, 0);
  steel.addColorStop(0, "#1d2850");
  steel.addColorStop(0.6, "#3a4a86");
  steel.addColorStop(1, "#5b6fb4");
  g.fillStyle = steel;
  g.fillRect(-40, -30, W + 80, H + 60);
  for (let i = 0; i < 6; i++) {
    const [x, y] = [isLeft ? 14 : mid + 34, 14 + i * 140];
    box(g, x, y, mid - 48, 124, 16, "rgba(10,16,44,.45)");
    box(g, x + 3, y + 3, mid - 54, 50, 13, "rgba(160,180,255,.10)");
    for (const [bx, by] of [[12, 12], [mid - 60, 12], [12, 112], [mid - 60, 112]]) dot(g, x + bx, y + by, 3.6, "#93a5e6");
  }
  // Warning stripes along the seam
  const sx = isLeft ? mid - 24 : mid;
  g.save();
  g.beginPath();
  g.rect(sx, -30, 24, H + 60);
  g.clip();
  g.fillStyle = "#ffcf3f";
  g.fillRect(sx, -30, 24, H + 60);
  g.fillStyle = "#141b3c";
  for (let y = -80; y < H + 60; y += 44) {
    g.beginPath();
    g.moveTo(sx, y);
    g.lineTo(sx + 24, y + side * 24);
    g.lineTo(sx + 24, y + side * 24 + 22);
    g.lineTo(sx, y + 22);
    g.fill();
  }
  g.restore();
  dot(g, mid, CY, 156, "#101839");
}

function paintLock(g: Pen) {
  g.translate(160, 160);
  g.lineWidth = 15;
  g.strokeStyle = "#8496d8";
  g.beginPath();
  g.arc(0, 0, 142, 0, TAU);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    g.rotate(TAU / 12);
    box(g, -9, -153, 18, 24, 5, "#dfe6ff");
  }
}

function door(g: Pen, side: 1 | -1, shift: number, t: number, lockTurn: number, isOpenable: boolean) {
  const isLeft = side < 0;
  const edge = isLeft ? -40 : mid;
  g.save();
  g.translate(side * shift, 0);
  g.beginPath();
  g.rect(edge, -30, mid + 40, H + 60);
  g.clip();
  const steel = picture("door" + side, mid + 40, H + 60, 1.5, (pen) => {
    pen.translate(-edge, 30);
    paintDoor(pen, side);
  });
  g.drawImage(steel, edge, -30, mid + 40, H + 60);
  // Its half of the shield, in a round lock
  g.save();
  g.translate(mid, CY);
  g.rotate(lockTurn);
  g.drawImage(picture("lock", 320, 320, 1.5, paintLock), -160, -160, 320, 320);
  g.restore();
  if (doorShield) g.drawImage(doorShield, mid - 217, CY - 217, 434, 434);
  const isBlinking = Math.sin(t * 22) > 0;
  for (const y of [120, 700]) {
    const x = isLeft ? 92 : W - 92;
    dot(g, x, y, 11, isOpenable ? "#3dffa8" : isBlinking ? "#ff4d5e" : "#7a1d2b");
    glow(g, x, y, 90, isOpenable ? "#3dffa8" : "#ff4d5e", isOpenable || isBlinking ? 0.8 : 0.1);
  }
  g.restore();
}

export function shield(g: Pen, c: Cast, t: number, clock: number) {
  if (!doorShield) {
    doorShield = document.createElement("canvas");
    doorShield.width = doorShield.height = c.model.canvas.width;
    c.model.set("partUp", 0);
    c.model.draw(0, 0);
    doorShield.getContext("2d")!.drawImage(c.model.canvas, 0, 0);
  }
  const shut = into(seg(t, 0.45, 0.8));
  const hit = seg(t, 0.8, 1.2);
  const open = inOut(seg(t, 2.35, 3.05));
  const isOpenable = t > 1.95;
  g.save();
  shake(g, t, 13 * (hit > 0 ? 1 - hit : 0) + 3 * seg(t, 2.3, 2.4) * (1 - open));
  if (t < 0.8) {
    shade(g, "#1a0b2a", 1);
    shade(g, "#ff2a45", 0.2 * seg(t, 0.1, 0.3) * (0.5 + 0.5 * Math.sin(t * 24)));
    model(g, c, 195, 400, 240, { spin: 360 * inOut(seg(t, 0, 0.6)) });
    label(g, "LOCKDOWN", 195, 170, 36, "#ff8b98", seg(t, 0.15, 0.3));
  } else {
    if (open > 0) page(g, 0.9 + 0.1 * out(open));
    shade(g, "#08102c", open > 0 ? 0.8 * (1 - open) : 1);
  }
  const gap = (1 - shut) * 236 + Math.sin(hit * Math.PI) * 9 * (1 - hit) + open * 250;
  const turn = (inOut(seg(t, 1.15, 1.6)) - inOut(seg(t, 2.05, 2.35))) * (Math.PI / 2);
  if (open > 0) glow(g, 195, 400, 420, "#9db4ff", 0.9 * Math.sin(Math.min(1, open * 1.2) * Math.PI));
  if (open < 1 && t > 0.44) {
    door(g, -1, gap, clock, turn, isOpenable);
    door(g, 1, gap, clock, turn, isOpenable);
  }
  // Sparks and steam where they meet
  for (let i = 0; i < 90; i++) {
    const a = seg(t, 0.8, 1.25 + rnd(i) * 0.3);
    if (a > 0 && a < 1) glow(g, 195 + (rnd(i, 1) - 0.5) * 420 * out(a), rnd(i, 2) * H + a * a * 90, 8 + 9 * rnd(i, 3), i % 2 ? "#ffe08a" : "#9db4ff", 1 - a);
  }
  for (const [from, n] of [[0.82, 0], [2.36, 60]]) {
    const a = seg(t, from, from + 0.8);
    for (let i = 0; i < 26 && a > 0 && a < 1; i++) {
      puff(g, 195 + (i % 2 ? 1 : -1) * (10 + out(a) * 150 * rnd(i + n)), rnd(i + n, 2) * H, 20 + 60 * out(a) * rnd(i + n, 3), 0.8 * (1 - a), i);
    }
  }
  // Goes on until the question is there.
  if (t > 1.3 && t < 1.95) {
    const y = lerp(40, H - 40, 0.5 - 0.5 * Math.cos(((clock - 1.3) / 0.65) * TAU));
    g.save();
    g.globalAlpha = 1 - seg(t, 1.88, 1.95);
    g.globalCompositeOperation = "lighter";
    const f = g.createLinearGradient(0, y - 90, 0, y + 6);
    f.addColorStop(0, "#4cc9ff00");
    f.addColorStop(1, "#4cc9ff77");
    g.fillStyle = f;
    g.fillRect(0, y - 90, W, 96);
    g.fillStyle = "#d6f5ff";
    g.fillRect(0, y, W, 3);
    g.restore();
  }
  const word = seg(t, 1.3, 1.4) * (1 - seg(t, 2.35, 2.5));
  sign(g, isOpenable ? "Access granted" : "Scanning...", 630, isOpenable ? "#3dffa8" : "#9fe4ff", word);
  if (t >= 0.8) shade(g, "#ffffff", 0.7 * (1 - seg(t, 0.8, 0.98)));
  g.restore();
  if (t > 2.75) {
    const k = seg(t, 2.75, 3.3);
    model(g, c, HOME.x, HOME.y, HOME.size * Math.max(0.01, back(k)), { spin: -180 * (1 - out(k)) });
  }
}
