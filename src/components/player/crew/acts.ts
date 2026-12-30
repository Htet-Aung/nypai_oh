import type { ActorName } from "@/components/player/crew/crew";
import { DIRECTIONS } from "@/components/player/crew/guide";
import { arc, backOut, bump, clamp, easeOut, lerp, linear, painted, part, random, TAU } from "@/components/player/crew/math";
import { BOX, MID, onScreen, type Airborne, type Happening, type Stage } from "@/components/player/crew/stage";

/*
 * What the animals do at their camps, over and over. Each is a plain function of time, so nothing piles up while a
 * camp is out of view.
 */

interface Act {
  /** How long until it starts over */
  ms: number;
  /** Where it begins on a question page that opens without an entrance. Below zero it does something once, before the first round. */
  start: number;
  /** How it stands on a picture that doesn't move, if that is different */
  still?: number;
  /** `age` is the time since it came onto the question page. */
  draw: (s: Stage, t: number, age: number) => void;
}

type Pen = CanvasRenderingContext2D;

const drawGlow = () =>
  painted("bulb-glow", 128, (g) => {
    const fill = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    fill.addColorStop(0, "rgba(255,222,120,1)");
    fill.addColorStop(1, "rgba(255,190,60,0)");
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
  });

/** A round white dot with a shadow, for the fox's thoughts */
function dot(g: Pen, x: number, y: number, r: number) {
  if (r <= 0) return;
  const picture = painted("dot", 96, (pen) => {
    const fill = pen.createRadialGradient(39, 34, 3, 48, 46, 30);
    fill.addColorStop(0, "#fff");
    fill.addColorStop(1, "#cfdcf2");
    pen.fillStyle = fill;
    pen.shadowColor = "#00110077";
    pen.shadowBlur = 14;
    pen.shadowOffsetY = 7;
    pen.beginPath();
    pen.arc(48, 46, 30, 0, TAU);
    pen.fill();
  });
  const k = r / 30;
  g.drawImage(picture, x - 48 * k, y - 46 * k, 96 * k, 96 * k);
}

function drop(g: Pen, x: number, y: number, r: number, turn: number) {
  if (r <= 0) return;
  const picture = painted("drop", 96, (pen) => {
    pen.translate(48, 52);
    pen.scale(20, 20);
    const fill = pen.createRadialGradient(-0.3, 0, 0, 0, 0.2, 1.4);
    fill.addColorStop(0, "#eafaff");
    fill.addColorStop(1, "#4fb4f0");
    pen.fillStyle = fill;
    pen.beginPath();
    pen.moveTo(0, -1.9);
    pen.bezierCurveTo(0.5, -0.8, 1, -0.2, 1, 0.3);
    pen.arc(0, 0.3, 1, 0, Math.PI);
    pen.bezierCurveTo(-1, -0.2, -0.5, -0.8, 0, -1.9);
    pen.fill();
  });
  const k = r / 20;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.drawImage(picture, -48 * k, -52 * k, 96 * k, 96 * k);
  g.restore();
}

/** The fox's idea. The bulb pops up over its head, and goes with it when it jumps. */
export const IDEA = { x: 4, size: 58, from: 5120, to: 7600 };
const foxHops = (t: number) => arc(t, 5180, 5520, 17);
/** How high the bulb is over the middle of the fox, and how much of it has popped up */
export const bulbAt = (t: number) => ({ y: -73 - foxHops(t) - 1.5 * Math.sin(t * 0.005), shown: part(t, IDEA.from, 5480, backOut) * (1 - part(t, 7350, IDEA.to)) });

/** Thinks hard. Every other time, it gets an idea. */
function fox(s: Stage, time: number) {
  const { g } = s;
  // After its entrance it still has its paw up, and calms down.
  if (time < 0) {
    s.shadow();
    if (time < -450) s.pose("idea", 1, { squash: 0.01 * Math.sin(time * 0.006) });
    else s.pose("calm", part(time, -450, 0, linear));
    return;
  }
  const t = time % 9000;
  const hasIdea = time < 9000;
  const up = hasIdea ? foxHops(t) : 0;
  s.shadow(up);
  if (t < 900) s.stand(t);
  else if (t < 1450) s.pose("think", part(t, 900, 1450, linear));
  else if (t < 5150) s.loop("hold", t - 1450, 2466);
  else if (hasIdea) {
    if (t < 7300) s.pose("idea", part(t, 5150, 5480, linear), { y: -up, squash: -0.05 * bump(t, 5180, 5480) + 0.07 * bump(t, 5500, 5720) + 0.01 * Math.sin(t * 0.006) });
    else if (t < 7750) s.pose("calm", part(t, 7300, 7750, linear));
    else s.stand(t - 7750);
  } else if (t < 5750) s.pose("think", 1 - part(t, 5150, 5750, linear));
  else s.stand(t - 5750);

  // Three dots in a row that rise one after another
  const end = hasIdea ? 5080 : 4900;
  if (t > 1500 && t < end) {
    for (let i = 0; i < 3; i++) {
      const shown = part(t, 1560 + i * 190, 1760 + i * 190, backOut) * (1 - part(t, end - 160, end));
      const wave = (t - 2250 - i * 170) % 1150;
      const rise = t > 2250 + i * 170 && wave < 430 ? Math.sin((wave / 430) * Math.PI) : 0;
      dot(g, MID.x + 3 + (i - 1) * 17, MID.y - 62 - 11 * rise, (5 + 0.8 * rise) * shown * s.mood);
    }
  }
  if (!hasIdea || t <= IDEA.from || t >= IDEA.to) return;
  const { y, shown } = bulbAt(t);
  const k = shown * s.mood;
  const flicker = 0.75 + 0.25 * Math.sin(t * 0.012);
  const glow = 62 * k;
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.75 * flicker;
  if (glow > 1) g.drawImage(drawGlow(), MID.x + 4 - glow, MID.y + y - glow, glow * 2, glow * 2);
  g.globalAlpha = 1;
  g.lineCap = "round";
  g.strokeStyle = `rgba(255,240,170,${k * flicker})`;
  g.lineWidth = 3.4;
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const way = -Math.PI + (i / 6) * Math.PI;
    const from = 30 + 3 * flicker;
    g.moveTo(MID.x + 4 + Math.cos(way) * from, MID.y + y - 5 + Math.sin(way) * from);
    g.lineTo(MID.x + 4 + Math.cos(way) * (from + 8 * k), MID.y + y - 5 + Math.sin(way) * (from + 8 * k));
  }
  if (k > 0) g.stroke();
  g.restore();
  if (!s.isBulbless) s.picture(s.shared.bulb[0], IDEA.x, y, IDEA.size * shown);
}

/** The lock, from the paws to the ground. On the way back it is part of the hedgehog's frames. */
const LOCK_HELD = [0.008, -0.492, 0.567];
const LOCK_DOWN = [-0.44, -0.83, 0.8];

/** It throws its lock this far up in the entrance, and catches it again on the question page. */
const CAUGHT = -400;
export const CATCHES = -1220;

/** Reaches up, catches the lock that comes down, and gives way under it. */
function catchLock(s: Stage, t: number) {
  s.shadow();
  if (!s.has("throw")) {
    s.pose("search", 0);
    return;
  }
  // The same frames as for the throw, backwards. The lock leaves the paws after the 10th.
  if (t < CAUGHT) s.pose("throw", lerp(30, 11, clamp((t - CATCHES - 100) / (CAUGHT - CATCHES - 100))) / 30);
  else if (t < CAUGHT + 100) s.pose("throw", lerp(10, 8, clamp((t - CAUGHT) / 100)) / 30, { squash: 0.05 * bump(t, CAUGHT, CAUGHT + 200) });
  else s.pose("door0", 1 - part(t, CAUGHT + 100, 0, linear), { squash: 0.05 * bump(t, CAUGHT, CAUGHT + 200) });
  const falls = (CAUGHT - t) / 1000;
  if (falls > 0 && falls < 0.6) s.picture(s.shared.lock[0], 4, -47 - 458 * falls * falls, (s.size * 0.84) / 2.2, 1.1 * falls, clamp((0.6 - falls) * 12));
}

/** Searches all around, senses danger, drops its lock and curls up. Once it feels safe, it picks the lock up again. */
function hedgehog(s: Stage, t: number) {
  const { g } = s;
  if (t < 0) {
    catchLock(s, t);
    return;
  }
  const up = arc(t, 4960, 5230, 17);
  s.shadow(up);
  const fallen = (t - 4950) / 1000;
  const k = clamp(fallen / 0.62);
  const bounce = (from: number, to: number, height: number) => (fallen > from && fallen < to ? 4 * height * ((fallen - from) / (to - from)) * (1 - (fallen - from) / (to - from)) : 0);
  const lock = [
    lerp(LOCK_HELD[0], LOCK_DOWN[0], k),
    lerp(LOCK_HELD[1], LOCK_DOWN[1], clamp(fallen / 0.26) ** 2) + bounce(0.26, 0.48, 0.2) + bounce(0.48, 0.62, 0.06),
    lerp(LOCK_HELD[2], LOCK_DOWN[2], k),
  ];
  if (t >= 4950 && t < 11350) {
    const [x, y] = onScreen([lock[0], -1, lock[2]], s.size);
    g.save();
    g.globalAlpha = 0.34 * Math.max(0.3, 0.17 - lock[1]) * part(t, 4950, 5100) * (1 - part(t, 10950, 11350));
    g.fillStyle = "#04100c";
    g.beginPath();
    g.ellipse(MID.x + x + 5, MID.y + y - 1, 17, 6, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  if (t < 4950) s.pose("search", t / 4950);
  else if (t < 5600) s.pose("curl", (t - 4950) / 650, { y: -up });
  else if (t < 7100) {
    const fear = part(t, 5600, 5750) * (1 - part(t, 6500, 7100));
    const breath = part(t, 5600, 6000) * (1 - part(t, 6700, 7100));
    s.pose("curl", 1, { x: 1.3 * Math.sin(t * 0.085) * fear, lean: 0.016 * Math.sin(t * 0.085) * fear, squash: 0.012 * Math.sin(t * 0.006) * breath });
  } else if (t < 9400) s.pose("peek", (t - 7100) / 2300);
  else if (t < 10100) s.pose("open", (t - 9400) / 700);
  else s.pose("pick", (t - 10100) / 2300);
  if (t >= 4950 && t < 7100) {
    const [x, y, scale] = onScreen([lock[0], lock[1] + 0.06, lock[2]], s.size);
    s.picture(s.shared.lock[0], x, y, ((s.size * 0.84) / 2.2) * scale, -0.42 * Math.sin(k * Math.PI) * Math.cos(fallen * 9));
  }
  if (t > 4930) s.picture(s.shared.bang[0], 4 + 1.6 * Math.sin(t * 0.07), -88, 56 * s.mood * part(t, 4930, 5110, backOut) * (1 - part(t, 5650, 5820)));
}

const EAT = { from: 5150, bite: 600, bites: 8 };
export const HOLE = { x: 13, y: 59, size: 108 };

/** Digs until it finds a golden acorn, pulls it out, eats it, and digs for the next one. */
function squirrel(s: Stage, t: number, age: number) {
  const { g } = s;
  const { from, bite, bites } = EAT;
  const full = from + bites * bite;
  s.shadow();
  // There is no hole yet on a question page that opened by itself.
  const dug = part(age, 100, 700);
  s.picture(s.shared.hole[0], HOLE.x, HOLE.y, HOLE.size, 0, dug);
  // The paws pull the dirt in, and it flies out behind.
  s.spray(t, 470, 3150, 70, { x: 4, y: 30, across: 74, up: 215, size: 15, life: 720, gap: 12 });
  if (t < 330) s.pose("lean", part(t, 0, 330, linear));
  else if (t < 3200) s.loop("dig", t - 330, 400, { y: 1.2 * Math.sin(t * 0.0314) });
  else if (t < 3900) s.pose("pull", part(t, 3200, 3900, (v) => v ** 1.4));
  else if (t < 4650) s.pose("pull", 1, { y: -arc(t, 3950, 4200, 13) - arc(t, 4230, 4460, 9) });
  else if (t < from) s.pose("mouth", part(t, 4650, from, linear));
  else if (t < full) {
    const into = (t - from) % bite;
    const step = into < 60 ? 0 : into < 120 ? 1 : into < 190 ? 2 : Math.min(6, 3 + Math.floor((into - 190) / ((bite - 190) / 4)));
    s.pose("eat", (Math.floor((t - from) / bite) * 7 + step) / 55);
  } else if (t < 10600) s.pose("gulp", part(t, full, 10600, linear));
  else s.stand(t - 10600);
  // The near edge of the hole hides its paws.
  g.save();
  g.beginPath();
  g.rect(0, MID.y + HOLE.y + 7, BOX.width, 60);
  g.clip();
  // Without the shadow around it, which would be twice as dark.
  g.beginPath();
  g.ellipse(MID.x + HOLE.x, MID.y + HOLE.y, 33, 17, 0, 0, TAU);
  g.clip();
  s.picture(s.shared.hole[0], HOLE.x, HOLE.y, HOLE.size, 0, dug);
  g.restore();
  if (t > 3700 && t < 4700) {
    for (let i = 0; i < 5; i++) {
      const k = (t - 3720 - i * 70) / 640;
      if (k <= 0 || k >= 1) continue;
      const way = -2.8 + i * 0.62;
      s.picture(s.shared.star[0], 4 + Math.cos(way) * (36 + 26 * easeOut(k)), -34 + Math.sin(way) * (34 + 24 * easeOut(k)), 19 * Math.sin(k * Math.PI), k * 2);
    }
  }
  if (t <= from || t >= full + 700) return;
  // Crumbs
  for (let b = 0; b < bites; b++) {
    for (let i = 0; i < 6; i++) {
      const k = (t - from - b * bite - 90 - i * 12) / 520;
      if (k <= 0 || k >= 1) continue;
      g.fillStyle = b > 5 || i % 3 === 0 ? "#a3622f" : i % 3 === 1 ? "#ffe9a8" : "#f2b53a";
      g.globalAlpha = 1 - k * k;
      g.beginPath();
      g.arc(MID.x + 14 + (random(b * 7 + i) - 0.5) * (12 + 52 * k), MID.y + 17 - 14 * k + 58 * k * k, 1.6 + 1.7 * random(b + i * 3), 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
  }
}

/** How the sheep hangs in the air while it paddles, until it drops at 6300 */
export function floating(t: number) {
  const up = t < 3000 ? 0 : Math.max(0, 84 * part(t, 3000, 4300) + 5 * Math.sin(t * 0.006) * part(t, 3600, 4300));
  const sway = part(t, 3300, 3900);
  // It comes closer to whoever looks down on the map.
  return { up, y: -up, grow: up * 0.0024, lean: 0.13 * Math.sin(t * 0.0042) * sway, x: 6 * Math.sin(t * 0.0021) * sway };
}
/** Its paddling starts here, and goes round in this long. */
export const PADDLES = { from: 3050, ms: 620 };

/** Floats away until it is above the clouds, panics, drops, sees stars, and shakes off the dirt. */
/** It lands on its belly, this much lower than it stands. That is part of its frames. For its size on the map. */
export const FLOP = 19;
/** How much it lies on the ground at this moment of its act, from 0 to 1 */
export const flopped = (t: number) => part(t, 6740, 6800) * (1 - part(t, 8750, 9200));

function sheep(s: Stage, t: number) {
  const air = floating(Math.min(t, 6300));
  const up = t < 6300 ? air.up : t < 6800 ? 84 * (1 - part(t, 6480, 6800, (v) => v * v)) : 0;
  const grow = up * 0.0024;
  s.isHigh = up > 34;
  s.shadow(up, flopped(t));
  if (t < 2500) s.stand(t);
  else if (t < 3050) s.pose("puff", part(t, 2500, 3050, linear), { squash: 0.05 * bump(t, 2500, 2800) });
  else if (t < 6300) s.loop("flail", t - PADDLES.from, PADDLES.ms, { y: -up, grow, lean: air.lean, x: air.x });
  else if (t < 6480) s.pose("puff", 1 - part(t, 6300, 6420, linear), { y: -up, grow, squash: -0.06 });
  else if (t < 6800) s.pose("crash", 0, { y: -up - FLOP * (1 - part(t, 6480, 6800, (v) => v * v)), grow, lean: 0.12 * bump(t, 6480, 6800), squash: -0.1 * bump(t, 6480, 6800) });
  else if (t < 8700) {
    const wobble = 0.27 * Math.exp(-(t - 6800) / 130) * Math.cos((t - 6800) * 0.021);
    s.loop("crash", t - 6800, 900, { squash: wobble });
  } else if (t < 9250) {
    s.pose("rise", part(t, 8700, 9250, linear), { squash: 0.06 * bump(t, 8700, 8950) - 0.05 * bump(t, 9000, 9280) });
  } else if (t < 10250) {
    const shaking = Math.sin((t - 9250) * 0.0359) * part(t, 9250, 9400) * (1 - part(t, 10080, 10250));
    s.loop("shake", t - 9250, 175, { x: 2.6 * shaking, lean: 0.045 * shaking });
  } else s.stand(t - 10250);

  s.dust(t, 6800, 11, { reach: 92, size: 46, ms: 850 });
  s.spray(t, 6800, 6880, 9, { y: 46, across: 120, up: 170, size: 12, life: 700 });
  if (t > 6950 && t < 8800) {
    const shown = part(t, 6950, 7150) * (1 - part(t, 8600, 8800));
    for (let i = 0; i < 4; i++) {
      const way = t * 0.0042 + (i * Math.PI) / 2;
      s.picture(s.shared.star[0], 16 + Math.cos(way) * 37, -58 + Math.sin(way) * 10, (15 + 4 * Math.sin(way)) * shown, way);
    }
  }
  s.spray(t, 9320, 10080, 34, { y: 4, across: 135, up: 95, size: 10, life: 560, gap: 46 });
  if (t <= 9250 || t >= 10900) return;
  for (let i = 0; i < 9; i++) {
    const k = (t - 9330 - i * 85) / 680;
    if (k > 0 && k < 1) s.picture(s.shared.puff[i % 5], (i % 2 ? 1 : -1) * (40 + 58 * easeOut(k)), 8 - 26 * random(i) - 16 * k, (16 + 22 * random(i + 2)) * (1 + k), i, (1 - k) * 0.8);
  }
}

/** On the question page the bear still looks after the map that burned, feels behind its back, and unrolls another one. */
export const UNROLLS = -420;
export const SEARCHES = UNROLLS - 1000;

/** Reads its map, then looks up and around to find the way. */
function bear(s: Stage, t: number) {
  s.shadow();
  const breath = { squash: 0.012 * Math.sin(t * 0.0032) };
  if (t < 0) {
    if (t < UNROLLS && s.has("again")) s.pose("again", part(t, SEARCHES, UNROLLS, linear));
    else s.pose("open", 1 - t / UNROLLS);
  }
  else if (t < 3300) s.loop("read", t, 3300, breath);
  else if (t < 3750) s.pose("up", part(t, 3300, 3750, linear), breath);
  else if (t < 7900) s.pose("look", part(t, 3750, 7900, linear), breath);
  else if (t < 8350) s.pose("up", 1 - part(t, 7900, 8350, linear), breath);
  else s.pose("read", 0, breath);
}

/** The rabbit's jumps, each lower than the one before. A lower jump spends less time in the air. */
export const JUMPS = (
  [
    ["jump", 62],
    ["jump", 54],
    ["jump", 40],
    ["small", 20],
    ["small", 9],
  ] as const
).reduce<{ clip: string; height: number; air: number; at: number; end: number }[]>((list, [clip, height]) => {
  const at = list[list.length - 1]?.end ?? 1250;
  const air = 620 * Math.sqrt(height / 62);
  return [...list, { clip, height, air, at, end: at + 520 + air + (clip === "jump" ? 330 : 380) }];
}, []);

/** The sheep without its wool. It looks at what is left of it on both sides, and shivers. */
function shorn(s: Stage, t: number) {
  s.shadow();
  if (t < 1100) s.stand(t);
  else if (t < 4500) s.pose("look", part(t, 1100, 4500, linear));
  else if (t < 5000) s.stand(t - 4500);
  else if (t < 6500) {
    const cold = part(t, 5000, 5200) * (1 - part(t, 6250, 6500));
    s.loop("shiver", t - 5000, 260, { x: 1.7 * Math.sin(t * 0.075) * cold, squash: 0.03 * cold });
  } else s.stand(t - 6500);
}

const tiredAt = JUMPS[JUMPS.length - 1].end;
export const REST = { tired: tiredAt, pants: tiredAt + 600, rests: tiredAt + 3600, stands: tiredAt + 4120, panting: 560 };

/** Tries to take off like a superhero, and runs out of breath. */
function rabbit(s: Stage, t: number) {
  const { tired, pants, rests, stands } = REST;
  const jump = JUMPS.find(({ at, end }) => t >= at && t < end);
  if (jump) {
    const into = t - jump.at;
    // The clip was made for a jump of 620 milliseconds.
    const u = into < 520 ? into : into < 520 + jump.air ? 520 + ((into - 520) / jump.air) * 620 : 1140 + (into - 520 - jump.air);
    const up = arc(u, 520, 1140, jump.height);
    s.shadow(up);
    s.pose(jump.clip, Math.min(1, u / 1520), { y: -up });
  } else {
    s.shadow();
    if (t < 700) s.stand(t);
    else if (t < 1250) s.pose("prep", part(t, 700, 1250, linear));
    else if (t < pants) s.pose("tire", part(t, tired, pants, linear));
    else if (t < rests) s.loop("pant", t - pants, REST.panting);
    else if (t < stands) s.pose("rest", part(t, rests, stands, linear));
    else s.stand(t - stands);
  }
  JUMPS.forEach(({ at, height, air }, i) => {
    const k = (t - at - 500) / 560;
    if (k > 0 && k < 1) {
      for (let n = 0; n < 5; n++) s.picture(s.shared.puff[n], (n / 4 - 0.5) * 74 * easeOut(k) - 6, 54 - 3 * k, (13 + height * 0.28) * (0.6 + 0.5 * random(n + i)) * (1 + k * 0.5), n, (1 - k) * 0.9);
    }
    if (height > 15) s.dust(t, at + 520 + air, 5, { reach: 46, size: 18, ms: 420 });
  });
  if (t <= pants - 250 || t >= rests + 200) return;
  // Sweat, and puffs of breath
  for (let i = 0; i < 7; i++) {
    const k = (t - pants + 100 - i * 430) / 760;
    if (k <= 0 || k >= 1) continue;
    const side = i % 2 ? 1 : -1;
    drop(s.g, MID.x + 6 + side * (30 + 17 * k), MID.y - 46 - 20 * k + 58 * k * k, 4.2 * s.mood * Math.min(1, k * 5) * (1 - part(k, 0.8, 1)), side * 0.5);
  }
  for (let i = 0; i < 5; i++) {
    const k = (t - pants - 130 - i * 560) / 470;
    if (k > 0 && k < 1 && t < rests) s.picture(s.shared.puff[i % 5], 28 + 22 * k, 2 + 3 * k, 6 + 12 * k, i, (1 - k) * 0.75);
  }
}

/** How high it flies, and how much bigger it is up there because it is closer */
const FLIGHT = { height: 62, grow: 0.3, flap: 330, lands: 560, turns: 360 };

/** Crouches, flaps its way there, and puts out its feet to land. */
function fly(s: Stage, { t, crouch, part: gone, settled, facing }: Airborne) {
  if (crouch < 1) {
    s.shadow();
    s.pose("up", crouch);
    return;
  }
  /** The same times on every flight, as parts of this one */
  const duration = t / (gone || 1);
  const lands = 1 - Math.min(0.24, FLIGHT.lands / duration);
  const turns = Math.min(0.14, FLIGHT.turns / duration);
  const lift = part(gone, 0, Math.min(0.24, 700 / duration)) * (1 - part(gone, lands - 0.06, 1));
  const up = FLIGHT.height * lift + 4 * lift * Math.sin(t * 0.019);
  s.shadow(up);
  const pose = { y: -up, grow: FLIGHT.grow * lift, lean: 0.13 * Math.sin(facing) * lift, squash: 0.1 * Math.sin(settled * Math.PI) };
  if (gone >= lands) {
    s.pose("land", (gone - lands) / (1 - lands), pose);
    return;
  }
  // It takes off and lands looking at the player, and in between it looks where it goes. It turns the short way.
  const near = Math.atan2(Math.sin(facing), Math.cos(facing));
  const turned = part(gone, 0, turns) * (1 - part(gone, lands - turns, lands));
  const side = (turn: number) => `dir${((Math.round((turn / TAU) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS}`;
  const clip = side(near * turned);
  for (const next of [clip, side(near * turned + 0.3), side(near * turned - 0.3)]) s.want(next);
  s.loop(clip, t, FLIGHT.flap, pose);
}

/** Flaps, looks around or hops, after a wait that is never the same. */
function owl(s: Stage, t: number) {
  if (s.airborne && s.has("dir0")) {
    fly(s, s.airborne);
    return;
  }
  const now = s.plan.now(t);
  const into = now ? t - now.at : 0;
  if (now?.kind === "flap") {
    const up = part(into, 0, 250) * (1 - part(into, now.lasts - 250, now.lasts)) * (10 + 5 * Math.cos((into / 300) * TAU));
    s.shadow(up);
    s.loop("flap", into, 300, { y: -up });
  } else if (now?.kind === "hop") {
    const hop = into % 900;
    const up = arc(hop, 255, 615, now.height);
    s.shadow(up);
    s.pose("hop", hop / 900, { y: -up });
  } else {
    s.shadow();
    if (now) s.pose("look", into / now.lasts);
    else s.stand(t);
  }
}

/** Ways across the lake that keep clear of the jetty and the boat */
const LEAPS = [
  [-90, 2, -42, -5],
  [-34, -28, 40, -34],
  [90, -8, 46, -26],
  [-84, -20, -14, -34],
];

function ripple(g: Pen, x: number, y: number, k: number, reach: number) {
  if (k <= 0 || k >= 1) return;
  g.save();
  g.globalAlpha = (1 - k) * 0.85;
  g.strokeStyle = "#dff5ff";
  g.lineWidth = 2.2 * (1 - k) + 0.5;
  for (const late of [0, 0.18]) {
    if (k <= late) continue;
    const r = 3 + reach * easeOut(k - late);
    g.beginPath();
    g.ellipse(MID.x + x, MID.y + y, r, r * 0.46, 0, 0, TAU);
    g.stroke();
  }
  g.restore();
}

function splash(g: Pen, x: number, y: number, t: number, count: number, seed: number) {
  for (let i = 0; i < count; i++) {
    const k = (t - i * 6) / (420 + 160 * random(seed + i));
    if (k <= 0 || k >= 1) continue;
    const way = (random(seed + i * 5) - 0.5) * 2;
    drop(g, MID.x + x + way * 24 * k, MID.y + y - (30 + 26 * random(seed + i * 2)) * 3.2 * k * (1 - k), (1.5 + 1.9 * random(seed + i * 3)) * (1 - k * 0.4), way * 0.8);
  }
}

function leap({ g, shared }: Stage, t: number, { path, isFlipped, lasts, height, scale }: Happening) {
  const [ax, ay, bx, by] = LEAPS[path];
  const [x0, y0, x1, y1] = isFlipped ? [bx, by, ax, ay] : [ax, ay, bx, by];
  const k = t / lasts;
  ripple(g, x0, y0, t / 1000, 22);
  ripple(g, x1, y1, (t - lasts * 0.93) / 1000, 26);
  if (k < 1) {
    const x = MID.x + lerp(x0, x1, k);
    const water = MID.y + lerp(y0, y1, k);
    const up = 4 * height * k * (1 - k);
    g.save();
    g.globalAlpha = 0.3 * Math.min(1, k * 8, (1 - k) * 8);
    g.fillStyle = "#062a4a";
    g.beginPath();
    g.ellipse(x + up * 0.2, water + 3, 15 * scale, 5 * scale, 0, 0, TAU);
    g.fill();
    g.restore();
    // Only the part above the water shows.
    g.save();
    g.beginPath();
    g.rect(0, 0, BOX.width, water + 1);
    g.clip();
    g.translate(x, water - up + 10 * (1 - Math.min(1, k * 7, (1 - k) * 7)));
    g.scale(x1 > x0 ? 1 : -1, 1);
    g.rotate(-Math.atan2(4 * height * (1 - 2 * k), Math.abs(x1 - x0)));
    const size = 52 * scale;
    g.drawImage(shared.fish[Math.floor(t / 38) % 8], -size / 2, -size / 2, size, size);
    g.restore();
    for (let i = 0; i < 5; i++) {
      const fall = (t - 120 - i * 90) / 480;
      const from = (120 + i * 90) / lasts;
      if (fall > 0 && fall < 1 && from < 0.8) drop(g, MID.x + lerp(x0, x1, from), MID.y + lerp(y0, y1, from) - 4 * height * from * (1 - from) + 70 * fall * fall, 1.7 * (1 - fall), 0);
    }
  }
  splash(g, x0, y0, t, 9, path * 9 + 1);
  splash(g, x1, y1, t - lasts * 0.93, 13, path * 5 + 3);
}

const FOREVER = 1e9;

export const ACTS: Record<ActorName, Act> = {
  fox: { ms: 18000, start: 0, draw: fox },
  hedgehog: { ms: 12400, start: 0, draw: hedgehog },
  // It still holds the acorn that it caught.
  squirrel: { ms: 12200, start: 3600, still: 10600, draw: squirrel },
  sheep: { ms: 12000, start: 10300, draw: sheep },
  shorn: { ms: 9300, start: 0, draw: shorn },
  bear: { ms: 9400, start: UNROLLS, still: 0, draw: bear },
  rabbit: { ms: 15000, start: 13300, draw: rabbit },
  owl: { ms: FOREVER, start: 0, draw: owl },
  pond: { ms: FOREVER, start: 0, draw: (s, t) => s.plan.recent(t).forEach((e) => leap(s, t - e.at, e)) },
};
