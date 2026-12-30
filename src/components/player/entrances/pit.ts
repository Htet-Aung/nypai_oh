import { HOLE } from "@/components/player/crew/acts";
import { ANIMAL_SIZE } from "@/components/player/crew/crew";
import { painted, part } from "@/components/player/crew/math";
import { Clip, loadPack, loadShared } from "@/components/player/crew/sprites";
import { animal, clamp, drawFilm, H, lerp, picture, random, smooth, TAU, W, type Frames, type Leg, type Scene, type Spot } from "@/components/player/entrances/kit";

/* ---------- FinTech Bank: the squirrel dives into its hole, and the camera rises above it, falls in after it, and breaks through the earth at the bottom to the question ---------- */

const STARTS = 40;
/** In the film, in seconds: the camera falls into the hole, there is only earth around it, it hits the bottom, and all of the broken earth is out of the way */
const INSIDE = 1.8;
const COVERED = 2;
const HITS = 3.13;
const ENDS = 3.85;
export const FALLS = STARTS + INSIDE * 1000;
export const BREAKS = STARTS + HITS * 1000;
/** The film shows one of its units, from one away, at this many units of the screen. */
const LENS = 420;
/** The film starts from where the picture of the hole on the map was taken, so the two are the same. */
const FARTHEST = 14.4;
const CLOSE = 0.9;
/** How fast it falls when it gets there, in units of the film a second */
const FALL = 3;
/** How far the camera is from the hole, until it is inside: slowly at first, and then as fast as it falls */
const distance = (second: number) => {
  const k = clamp(second / INSIDE);
  return FARTHEST * Math.exp((3 * k * k - 2 * k ** 3) * Math.log(CLOSE / FARTHEST) - (k ** 3 - k * k) * ((FALL * INSIDE) / CLOSE));
};
/** How big a unit of the film is in the picture of the hole, in parts of the picture */
const REACH = 1 / 6;
/** The map gets this much bigger at most. By then hardly any of it is left. */
const CLOSEST = 14;

/**
 * From here on the squirrel dives, head first, in frames that were taken for it. It begins in one of four poses,
 * whichever is close to what it is doing. After the first few frames they are all the same.
 * In the air the film takes over: the squirrel is in there too, so it really goes into the hole, behind its near edge.
 * The film was made with the way and the sizes below, so they can't change without it.
 */
const DIVES = 0.3;
const GONE = 1.2;
const TAKES_OVER = 0.62;
const FRAMES = 36;
/** Only these are needed. */
const LAST = 15;
const LEAD_MS = STARTS + DIVES * 1000;
const BLEND_MS = 110;
type View = "dig" | "up" | "eat" | "still";
const EAT = { from: 5150, bite: 600, chewed: 560, to: 9950 };
const DIG = { from: 330, ms: 400, to: 3130 };
function plan(now: number): { view: View; leg: Leg } {
  const go = (view: View, to: number, speed = 0) => ({ view, leg: { from: now, to, ms: LEAD_MS, speed } });
  if (now < 3050) return go("dig", Math.min(DIG.to, DIG.from + Math.max(0, Math.ceil((now + 140 - DIG.from) / DIG.ms)) * DIG.ms), 1);
  if (now < 4650) return go("up", 4500);
  const bite = Math.floor((Math.max(now, EAT.from) - EAT.from + 40) / EAT.bite);
  if (now < EAT.to && bite < 8) return go("eat", EAT.from + bite * EAT.bite + EAT.chewed);
  // About to dig again
  if (now > 11860) return go("dig", 12200 + DIG.from, 1);
  return go("still", Math.max(10700, now + LEAD_MS));
}
/** It gets off the ground after this part of the dive, and this high above the straight way, in pixels of the map. */
const LEAPS = 0.2;
const LEAP = 52;
/** The hole gets this much wider while the squirrel dives, so it fits. The camera makes up for that on its way in. */
const WIDER = 0.35;
/** It would go this far down. */
const DEEP = 166;
/** In its frames it is this much smaller than usual, to leave room for the tail. */
const ROOM = 0.6;
/** From the middle of the hole to the end of the dirt around it */
const RIM = 33;

/** Dirt flies up from this second on, when its head is in the hole. */
const SPLASH = 1;
/** For what it feels like: it pushes off, and it goes into the dirt */
export const LEAVES = STARTS + (DIVES + LEAPS * (GONE - DIVES)) * 1000;
export const ENTERS = STARTS + SPLASH * 1000;
const CLODS = 12;

/** Trodden soil that fades out to all sides. Around the hole it takes the place of the map, which was painted from the side. */
const soil = () =>
  painted("soil", 512, (pen) => {
    pen.fillStyle = "#7c5a3d";
    pen.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1500; i++) {
      pen.fillStyle = i % 3 === 0 ? "#94704d" : i % 3 === 1 ? "#5f432d" : "#86623f";
      pen.globalAlpha = 0.1 + 0.25 * random(i + 5000);
      pen.beginPath();
      pen.ellipse(512 * random(i), 512 * random(i + 2000), 1 + 9 * random(i + 4000) ** 3, 1 + 6 * random(i + 3000) ** 3, 3 * random(i + 1000), 0, TAU);
      pen.fill();
    }
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = "destination-in";
    const fade = pen.createRadialGradient(256, 256, 100, 256, 256, 254);
    fade.addColorStop(0, "#000");
    fade.addColorStop(0.5, "#000a");
    fade.addColorStop(1, "#0000");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 512, 512);
  });

export const pit: Scene<Record<View, Clip> & { clod: Frames }> = {
  from: 0,
  ms: STARTS + ENDS * 1000,
  opens: STARTS + COVERED * 1000,
  // The camera moves right away.
  begins: () => 0,
  route: (now) => [plan(now).leg],
  film: {
    name: "pit",
    pace: [
      [STARTS, 0],
      [STARTS + ENDS * 1000, ENDS],
    ],
  },
  async load() {
    const [pack, { clod }] = await Promise.all([loadPack("squirrel-act"), loadShared()]);
    // Painted now, because that takes a moment.
    soil();
    return { dig: new Clip(pack.dig), up: new Clip(pack.up), eat: new Clip(pack.eat), still: new Clip(pack.still), clod };
  },
  draw(g, t, { clod, ...views }, at, show, film) {
    const second = Math.max(0, (t - STARTS) / 1000);
    const scale = at.size / ANIMAL_SIZE;
    const dug = { x: at.x + HOLE.x * scale, y: at.y + HOLE.y * scale, size: HOLE.size * scale };
    // The map and the hole in the film grow together, until the film fills the screen.
    const mouth = { x: dug.x, y: dug.y };
    const moved = smooth(clamp(second / 1.44));
    const to = { x: lerp(mouth.x, W / 2, moved), y: lerp(mouth.y, H / 2, moved) };
    const reach = REACH * dug.size;
    const small = ((reach * distance(0)) / LENS) ** (1 - moved);

    const closer = (small * LENS) / distance(second) / reach;
    const zoom = Math.min(CLOSEST, closer);
    const onGround = (draw: () => void) => {
      g.save();
      g.translate(to.x, to.y);
      g.scale(zoom, zoom);
      g.translate(-mouth.x, -mouth.y);
      show.onMap(draw);
      g.restore();
    };
    const wider = 1 + WIDER * part(second, 0.2, 0.75) * (1 - part(second, 1.15, 1.78));
    const drawHole = () => {
      if (!film) return;
      g.save();
      g.globalAlpha = clamp((second - 0.08) / 0.35);
      g.translate(to.x, to.y);
      g.scale(small * wider, small * wider);
      g.translate(-W / 2, -H / 2);
      drawFilm(g, film);
      g.restore();
    };

    const dive = (second - DIVES) / (GONE - DIVES);
    const frame = Math.min(LAST - 1, Math.round(clamp(dive) * (FRAMES - 1)));
    const own = views[plan(show.body.from).view];
    const clipOf = (i: number) => (i < own.length ? own : views.dig);
    if (second < TAKES_OVER) for (let i = frame; i < LAST; i++) clipOf(i).want(i);
    const seen = clamp((second - DIVES) / (BLEND_MS / 1000));
    const air = clamp((dive - LEAPS) / (1 - LEAPS));
    if (second < INSIDE) {
      show.zoomMap({ from: mouth, to, scale: zoom });
      onGround(() => {
        if (seen < 1) show.body.act(t, at);
        else {
          show.body.shadow(130 * smooth(clamp(air * 1.6)), at);
          show.body.act(t, at, { isAway: true, mood: 1 - part(second, 0.5, 0.9) });
        }
      });
      picture(g, soil(), to.x, to.y, 2 * RIM * scale * closer * wider * lerp(2.2, 4.2, part(second, 0.8, 1.5)), 0, part(second, 0.75, 1.25));
    }
    // It throws up some dirt as it goes in, behind it.
    onGround(() => {
      for (let i = 0; i < CLODS; i++) {
        const k = (second - SPLASH - 0.12 * random(i)) / (0.3 + 0.12 * random(i + 40));
        if (k <= 0 || k >= 1) continue;
        const way = (i / (CLODS - 1)) * 2 - 1;
        const x = dug.x + way * (24 + 40 * k * (0.6 + random(i + 10))) * scale;
        const y = dug.y + (4 - (40 + 50 * random(i + 20)) * 4 * k * (1 - k) * (1 - 0.4 * Math.abs(way)) + 12 * k) * scale;
        picture(g, clod[i % clod.length], x, y, (7 + 9 * random(i + 30)) * scale, way * 5 * k, 1 - k ** 4);
      }
    });
    drawHole();
    if (seen <= 0 || (film && second >= TAKES_OVER) || dive >= 1) return;
    const diver = clipOf(frame).get(frame);
    if (!diver) return;
    const spot: Spot = {
      x: lerp(at.x, dug.x, smooth(air)),
      y: lerp(at.y, dug.y + DEEP * scale, air ** 2.1) - LEAP * scale * Math.sin(Math.PI * air ** 0.8),
      size: at.size / ROOM,
    };
    onGround(() => {
      g.globalAlpha = seen;
      animal(g, [diver], 0, spot, { squash: 0.12 * Math.sin(Math.PI * clamp(dive / LEAPS)) });
    });
  },
};
