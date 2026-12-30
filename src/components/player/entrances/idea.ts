import { bulbAt, IDEA } from "@/components/player/crew/acts";
import { ANIMAL_SIZE } from "@/components/player/crew/crew";
import { painted, part } from "@/components/player/crew/math";
import { loadShared } from "@/components/player/crew/sprites";
import { clamp, drawFilm, easeOut, H, lerp, light, picture, random, TAU, type Frames, type Leg, type Pen, type Scene } from "@/components/player/entrances/kit";

/* ---------- AI Lab: the fox has an idea right away, so bright that the bulb cannot take it ---------- */

/** The bulb is a film. It pops up, grows, overheats, cracks from one spot outward, and explodes. */
const FILM_AT = 0;
const BURSTS = 1640;
const ENDS = BURSTS + 1383;
/** The middle of the glass when it bursts */
const BULB = { x: 195, y: 330 };
/** It starts small, above the head of the fox: just where the bulb of its own ideas is, which is a picture of 200 units of the film. */
const ABOVE = { x: IDEA.x / ANIMAL_SIZE, y: -73 / ANIMAL_SIZE, scale: IDEA.size / 200 / ANIMAL_SIZE };
/** The middle of the whole bulb in the film while it is small */
const SMALL = { x: 195, y: 360 };
const ZOOM = { from: 300, to: 960 };

/** One warm flash that fills the screen. The question page takes its place behind it. */
function flash(g: Pen, alpha: number, reach: number) {
  if (alpha <= 0 || reach <= 0) return;
  const soft = painted("flash", 256, (pen) => {
    const fill = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(0.55, "#fffaf0");
    fill.addColorStop(1, "#fff1d400");
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 256, 256);
  });
  g.save();
  g.globalAlpha = alpha;
  if (reach < 1) {
    const r = 1300 * reach;
    g.drawImage(soft, BULB.x - r, BULB.y - r, r * 2, r * 2);
  } else {
    g.fillStyle = "#fffaf0";
    g.fillRect(-30, -30, 450, H + 60);
  }
  g.restore();
}

/** Glowing bits of the filament. They fall off the screen like everything else. */
function embers(g: Pen, t: number) {
  const s = (t - BURSTS) / 1000;
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const way = random(i + 60) * TAU;
    const at = (q: number): [number, number] => {
      const far = 20 + ((200 + 820 * random(i + 61)) * (1 - Math.exp(-q * 3.2))) / 3.2;
      return [BULB.x + Math.cos(way) * far, BULB.y + Math.sin(way) * far + 820 * q * q];
    };
    const cools = part(s, 0.1, 1);
    g.strokeStyle = `rgb(255,${Math.round(lerp(214, 96, cools))},${Math.round(lerp(130, 30, cools))})`;
    g.lineWidth = lerp(2.8, 1.5, cools);
    g.beginPath();
    g.moveTo(...at(Math.max(0, s - 0.028)));
    g.lineTo(...at(s));
    g.stroke();
  }
  g.restore();
}

/** The fox is in the middle of its idea, with its bulb on. That bulb is the one that bursts. */
const hasBulb = (now: number) => now >= IDEA.from && now < 7540;

/** From any thought to the idea, which it then keeps until the bulb bursts */
function route(now: number): Leg[] {
  const [thinks, wonders, turns, gets, had] = [900, 1450, 2683, 5150, 5480];
  const jump: Leg = { from: gets, to: had, ms: 300 };
  const wait: Leg[] = [{ from: wonders, to: turns, ms: 190, speed: 4 }, jump];
  // Halfway through a round of thinking it looks the way it does right before an idea.
  const cycle = now % 9000;
  const isIdle = now >= 9000;
  if (!isIdle && cycle >= gets) {
    if (cycle < 7300) return [{ from: cycle, to: Math.min(7250, cycle + 1200), ms: 1300, speed: 0 }];
    if (cycle < 7750) return [{ from: cycle, to: 7250, ms: 240, speed: 0 }];
  }
  if (cycle >= wonders && cycle < gets) {
    const to = cycle < 3916 ? turns : gets - 1;
    return [{ from: cycle, to, ms: 90 + 0.14 * Math.abs(to - cycle), speed: 2 }, jump];
  }
  const thinking = cycle >= thinks && cycle < wonders ? cycle : isIdle && cycle >= gets && cycle < 5750 ? wonders - ((cycle - gets) * 550) / 600 : thinks;
  return [{ from: thinking, to: wonders, ms: 40 + 0.27 * (wonders - thinking), speed: 3 }, ...wait];
}

export const idea: Scene<{ bulb: Frames }> = {
  from: 0,
  ms: ENDS,
  opens: BURSTS + 40,
  home: -950,
  route,
  // The bulb pops up with the tap. If it is already there, it goes on from there.
  begins: (now) => (hasBulb(now) ? ZOOM.from : 0),
  film: {
    name: "bulb",
    pace: [
      [FILM_AT, 0],
      [ZOOM.from, 0.5],
      [ZOOM.to, 1],
      [BURSTS, 1.55],
      [ENDS, 2.933],
    ],
  },
  async load() {
    return { bulb: (await loadShared()).bulb };
  },
  draw(g, t, cast, at, show, film) {
    const s = (t - BURSTS) / 1000;
    const zoom = part(t, ZOOM.from, ZOOM.to);
    const heat = part(t, 480, BURSTS);
    const { body } = show;
    const isLit = hasBulb(body.from);
    const since = t - body.starts;
    // It bobs along with the fox.
    const bob = isLit ? bulbAt(body.momentAt(t)).y : -73;
    const head = { x: at.x + at.size * ABOVE.x, y: at.y + (at.size * bob) / ANIMAL_SIZE };
    if (s < 0.04) {
      show.onMap(() => {
        body.act(t, at, { mood: 1 - part(since, 0, 200), isBulbless: true });
      });
      // The light falls on everything around the bulb.
      const [x, y] = [lerp(head.x, BULB.x, zoom), lerp(head.y, BULB.y, zoom)];
      light(g, x, y, lerp(at.size * 0.6, lerp(300, 640, heat), zoom), "#ffb452", part(t, 80, 260) * (0.35 + 0.45 * heat));
      if (heat > 0.45) show.shake(3.6 * (heat - 0.45));
    }
    if (s > -0.13) flash(g, 1 - part(t, BURSTS + 150, BURSTS + 820, (v) => 1 - (1 - v) ** 1.9), part(s, -0.13, 0, (v) => v * v));
    if (s >= 0 && s < 0.05) show.shake(12);
    const small = isLit ? lerp(bulbAt(body.from).shown, 1, part(since, 0, 200)) : 1;
    if (isLit && zoom < 0.05 && !film?.isShowing()) picture(g, cast.bulb[0], head.x, head.y, IDEA.size * small * (at.size / ANIMAL_SIZE));
    else if (film) {
      // From above its head to the middle of the screen
      const scale = lerp(at.size * ABOVE.scale * small, 1, zoom ** 1.3);
      const from = { x: lerp(SMALL.x, BULB.x, zoom), y: lerp(SMALL.y, BULB.y, zoom) };
      g.save();
      g.translate(lerp(head.x, BULB.x, zoom), lerp(head.y, BULB.y, zoom));
      g.scale(scale, scale);
      g.translate(-from.x, -from.y);
      drawFilm(g, film);
      g.restore();
    }
    if (s < 0) return;
    embers(g, t);
    // A thin shell of air
    const ring = easeOut(clamp(s / 0.5));
    if (ring >= 1) return;
    g.save();
    g.globalAlpha = (1 - ring) * 0.7;
    g.strokeStyle = "#ffffff";
    g.lineWidth = 22 * (1 - ring) + 1;
    g.beginPath();
    g.arc(BULB.x, BULB.y, 60 + ring * (H * 0.62), 0, TAU);
    g.stroke();
    g.restore();
  },
};
