import { JUMPS as HOPS, REST } from "@/components/player/crew/acts";
import { ANIMAL_SIZE } from "@/components/player/crew/crew";
import { clamp, easeOut, part, random, TAU } from "@/components/player/crew/math";
import { loadPack, loadShared, openAll, openLater } from "@/components/player/crew/sprites";
import { animal, between, drawFilm, H, landOnPage, lerp, light, picture, shadow, spinning, W, type Frames, type Leg, type Pen, type Scene, type Spot } from "@/components/player/entrances/kit";

/* ---------- Launch Pad: the rabbit jumps out of the map and off the screen, takes off from below it, and lands at its camp on the question page ---------- */

/** It is down in a crouch, and off it goes. */
export const JUMPS = 710;
/** Its leap ends below the screen. Its engines start as it drops out of sight. */
const DOWN = 1650;
export const IGNITES = 1530;
/** Moments of the flight: it lifts off and leaves the screen, and then its smoke clears. */
const FILM = { lifts: 0.65, shows: 1.1, gone: 2.1 };
/** It comes back into view, and leaves over the top. */
export const LIFTS = IGNITES + 480;
export const GONE = LIFTS + 1360;
/** From times of the scene to moments of the flight. The film was cut to these, so it can always play at its normal speed. */
const PACE: [number, number][] = [
  [IGNITES, 0.2],
  [LIFTS, FILM.shows],
  [GONE, FILM.gone],
  [GONE + 2880, 5.41],
];
const OPENS = GONE + 450;
const RETURNS = OPENS + 230;
export const LANDS = RETURNS + 560;
const STANDS = LANDS + 330;

/** How big it is right in front of the player */
const CLOSE = 460;
/** On a map that is zoomed out it starts out small, so there it comes even closer and jumps higher. Otherwise it is only big once it is gone. */
const FAR = 0.4;
/** How high it jumps, in the size it has halfway. Up to here at least, or the player would miss it at a camp far down. */
const HOP = { by: 0.55, to: 640 };
/** It comes down at least this far to the side. */
const ACROSS = 90;
const FLIES = 215;
/** The parts of its jump in the frames of "jump": down, through the air, and landing */
const JUMP = { off: 0.34, top: 0.5, down: 0.66, lands: 0.85, stands: 0.96 };

const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

/** The air that rushes past it, up while it falls */
function gusts(g: Pen, k: number, { x, y, size }: Spot, strength: number) {
  g.save();
  g.lineCap = "round";
  g.strokeStyle = "#fff";
  for (let i = 0; i < 26; i++) {
    const turn = k * (2.6 + random(i)) + random(i + 20);
    const at = turn % 1;
    const side = (random(i + Math.floor(turn) * 31) - 0.5) * size * 1.05;
    const long = size * (0.12 + 0.2 * random(i + 9));
    const from = y - (at - 0.5) * size * 1.5;
    g.globalAlpha = 0.85 * Math.sin(at * Math.PI) * strength;
    g.lineWidth = 2 + 3 * random(i + 3);
    g.beginPath();
    g.moveTo(x + side, from);
    g.quadraticCurveTo(x + side * 1.08, from + long / 2, x + side * 1.02, from + long);
    g.stroke();
  }
  g.restore();
}

/**
 * Its crouch before a jump, in its act: this long after the jump begins. In the air it lands first, and what is the
 * landing on the map is already the crouch for this jump.
 */
const CROUCH_MS = 350;
const LANDING = { from: 1140, down: 80 };
function route(now: number): Leg[] {
  const { tired, pants, rests, stands, panting } = REST;
  const crouch: Leg = { from: HOPS[0].at, to: HOPS[0].at + CROUCH_MS, ms: 260, speed: 0.6 };
  const goggles = (from: number): Leg => ({ from, to: 1250, ms: 60 + 0.45 * (1250 - from), speed: 2 });
  const hop = HOPS.findIndex(({ at, end }) => now >= at && now < end);
  if (hop >= 0) {
    const { at, end, air } = HOPS[hop];
    const lands = at + 520 + air + LANDING.down;
    if (now < at + CROUCH_MS) return [{ from: now, to: at + CROUCH_MS, ms: 80 + 0.7 * (at + CROUCH_MS - now) }];
    if (now < lands) return [{ from: now, to: lands, ms: 60 + 0.8 * (lands - now), speed: 0.6 }];
    // It comes up from the landing and goes right down again.
    if (hop < HOPS.length - 1) return [{ from: now, to: HOPS[hop + 1].at + CROUCH_MS, ms: 120 + 0.6 * (HOPS[hop + 1].at + CROUCH_MS - now) }];
    return [{ from: now, to: end - 1, ms: 40 + 0.5 * (end - now) }, crouch];
  }
  // It pulls itself together.
  if (now >= tired && now < pants) return [{ from: now, to: tired, ms: 100 + 0.3 * (now - tired), speed: -1 }, crouch];
  if (now >= pants && now < rests) {
    const into = (now - pants) % panting;
    const to = into < panting / 2 ? now - into : now - into + panting - 1;
    return [{ from: now, to, ms: 60 + 0.4 * Math.abs(to - now), speed: 0 }, { from: pants - 1, to: tired, ms: 260, speed: 0 }, crouch];
  }
  if (now >= rests && now < stands) return [{ from: now, to: stands, ms: 40 + 0.4 * (stands - now), speed: 2 }, goggles(700), crouch];
  return [goggles(now >= 700 && now < 1250 ? now : 700), crouch];
}

export const launch: Scene<{ jump: Frames; leap: Frames; burn: Frames; spin: Frames; puff: Frames }> = {
  from: JUMPS,
  route,
  // After such a flight it is out of breath.
  home: REST.tired - 60,
  ms: STANDS + 120,
  opens: OPENS,
  arrives: STANDS,
  film: {
    name: "smoke",
    pace: [
      [IGNITES, 0],
      [IGNITES + 3700, 3.7],
    ],
    isLoose: true,
  },
  async load() {
    const [pack, base, shared] = await Promise.all([loadPack("rabbit-act"), loadPack("rabbit"), loadShared()]);
    const jump = await openAll(base.jump);
    const [leap, burn, spin] = openLater(pack.leap, pack.burn, pack.spin);
    return { jump, leap, burn, spin, puff: shared.puff };
  },
  draw(g, t, cast, home, show, film) {
    const u = between(PACE, t);
    const rumble = t < IGNITES ? 0 : (3 + 5 * seg(u, 0.2, 0.9) ** 3 + 8 * seg(u, 0.9, 1.2) * (1 - seg(u, 1.6, 2.2))) * (1 - seg(u, 1.9, 2.7));
    show.shake(rumble * 0.8);

    if (t < JUMPS) {
      show.onMap(() => {
        show.body.act(t, home, { mood: 1 - part(t, show.body.starts, show.body.starts + 160), nudge: { squash: 0.08 * part(t, JUMPS - 160, JUMPS) } });
      });
      return;
    }

    const floor = show.floor();
    const leap = () => {
      // One arc out of the map, over the player and down past the bottom of the screen. It gets bigger by the same factor
      // all the time, so it grows slowly at first and fast at the end, like anything that flies at you.
      const k = (t - JUMPS) / (DOWN - JUMPS);
      const more = Math.max(1, ANIMAL_SIZE / home.size) ** FAR;
      const close = CLOSE * more;
      const rise = Math.max(HOP.by * Math.sqrt(home.size * close) * more, home.y - HOP.to);
      const drop = floor + close * 0.6 - home.y;
      // The speed that takes it just that high
      const speed = 2 * (rise + Math.sqrt(rise * (rise + drop)));
      const way = home.x < W / 2 ? 1 : -1;
      const across = way * Math.max(ACROSS, Math.abs(W / 2 - home.x));
      const at: Spot = {
        x: home.x + across * k,
        y: home.y + ((speed + drop) * k - speed) * k,
        size: home.size * (close / home.size) ** k,
      };
      show.onMap(() => shadow(g, home, 1 - part(k, 0, 0.35)));
      const dust = (t - JUMPS) / 420;
      for (let i = 0; i < 9 && dust < 1; i++) {
        const turn = (i / 9) * TAU;
        const far = home.size * (0.2 + 0.5 * easeOut(dust));
        picture(g, cast.puff[i % cast.puff.length], home.x + Math.cos(turn) * far, home.y + home.size * 0.36 + Math.sin(turn) * far * 0.3, home.size * (0.2 + 0.2 * dust), turn, 0.85 * (1 - dust));
      }
      // The wind gets hold of its ears on the way down.
      gusts(g, k, at, part(k, 0.45, 0.85));
      // Until the frames are open, those of its jump on the map stand in.
      const [frames, pose] = cast.leap.length ? [cast.leap, k] : [cast.jump, lerp(JUMP.off, JUMP.down, k)];
      animal(g, frames, pose, at, { squash: 0.08 * (1 - part(k, 0, 0.1)) - 0.1 * part(k, 0.1, 0.5), lean: way * 0.2 * k });
    };
    if (t < IGNITES) {
      leap();
      return;
    }

    // The bottom of the film is the bottom of the screen, also on a phone that is not as tall as the stage.
    const up = H - floor;
    if (film) drawFilm(g, film, Math.sin(u * 83) * rumble * 0.3, Math.cos(u * 97) * rumble * 0.3 - up);
    if (t < DOWN) leap();

    if (t < GONE) {
      // Its light comes first. Then it goes up and away, in front of its own smoke so it is easy to see.
      const start = floor + FLIES * 0.6;
      light(g, W / 2, floor + 30, 330, "#ff8a2c", 0.6 * part(t, IGNITES, IGNITES + 320) * (1 - part(u, 1.1, 1.6)));
      if (u < FILM.lifts) return;
      // Its feet stay on the tip of the flame in the film.
      const tip = H / 2 + (H / 2 - (-2.3 + 14 * ((u - FILM.lifts) / (FILM.gone - FILM.lifts)) ** 1.8) * 100) * (1 + 24 / H) - up;
      const ahead = start + FLIES * 0.36 - tip;
      const at: Spot = { x: W / 2 + 9 * Math.sin(u * 7), y: start - (ahead + Math.hypot(ahead, 70)) / 2, size: FLIES };
      if (at.y < -FLIES) return;
      light(g, at.x, at.y + FLIES * 0.5, FLIES * 0.85, "#ff7a1f", 0.5);
      if (u < 0.95) spinning(g, cast.burn, (t * 0.018) / 12, at);
      else animal(g, cast.spin, 0.5 + 0.5 * Math.sin((u - FILM.lifts) * 9), at, { squash: -0.08 + 0.02 * Math.sin(u * 60), lean: 0.05 * Math.sin((u - FILM.lifts) * 7) });
      return;
    }

    if (t < RETURNS || t >= STANDS) return;
    // Back down through the last of the smoke, onto the question page
    landOnPage(g, t, { from: RETURNS, lands: LANDS, home: show.camp(), puff: cast.puff, shake: show.shake }, (at, pose) => {
      const progress = t < LANDS ? lerp(JUMP.top, JUMP.down, seg(t, RETURNS, LANDS)) : lerp(JUMP.lands, JUMP.stands, part(t, LANDS + 40, STANDS));
      animal(g, cast.jump, progress, at, pose);
    });
  },
};
