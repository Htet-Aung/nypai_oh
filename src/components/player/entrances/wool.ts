import { FLOP, floating, flopped, PADDLES } from "@/components/player/crew/acts";
import { ANIMAL_SIZE, ANIMAL_UP, FIRE, SHEEP_STEP } from "@/components/player/crew/crew";
import { part } from "@/components/player/crew/math";
import { loadPack, loadShared, openLater, shotsOf } from "@/components/player/crew/sprites";
import { animal, clamp, drawFilm, easeOut, landOnPage, lerp, random, spinning, TAU, tuft, type Frames, type Leg, type Scene, type Spot } from "@/components/player/entrances/kit";

/* ---------- Cloud Forge: the sheep floats up like it always does, but this time it comes all the way to the player, and its wool swells until it bursts, covers the screen, and blows away. What is left of it drops onto the question page ---------- */

export const BURSTS = 1330;
/** Its wool begins to swell. It still paddles, and there are frames for four moments of that. */
const SWELLS = BURSTS - 500;
const STARTS_AT = 4;
const STEP = PADDLES.ms / STARTS_AT;
/** It is right in front of the player */
const NEAR: Spot = { x: 195, y: 430, size: 330 };
const CLOSE_BY = BURSTS - 160;
/** Whether it is off the ground at this moment of its act */
const isUp = (moment: number) => moment < 6800 && floating(moment).up > 3;
const RETURNS = 3020;
export const LANDS = 3600;
const RISES = 4330;
const STANDS = RISES + 520;
const CAMPFIRE = { x: (FIRE.x - SHEEP_STEP.x) / ANIMAL_SIZE, y: (ANIMAL_UP + FIRE.y - SHEEP_STEP.y) / ANIMAL_SIZE };

/** From whatever it is doing into the air. Wherever it is, it only goes there once. */
function route(now: number): Leg[] {
  const up = PADDLES.from + 6 * STEP;
  const last = PADDLES.from + 20 * STEP;
  if (now >= 2500 && now < 3500) return [{ from: now, to: up, ms: 200 + 0.7 * (up - now) }];
  if (now >= 3500 && now < 6100) {
    const next = Math.min(last, PADDLES.from + Math.ceil((now + 260 - PADDLES.from) / STEP) * STEP);
    return [{ from: now, to: next, ms: next - now + 60 }];
  }
  // It is about to drop, or drops already: it catches itself in the air.
  if (now >= 6100 && now < 6800) return [{ from: now, to: last, ms: 220 + 0.55 * Math.max(0, now - last) }];
  const lift: Leg = { from: 2500, to: up, ms: 1150 };
  // It gets up and shakes itself first, only faster.
  if (now >= 6800 && now < 9250) return [{ from: now, to: 9250, ms: 240 + 0.2 * (9250 - now), speed: 2 }, lift];
  if (now >= 9250 && now < 10700) return [{ from: now, to: 10700, ms: 60 + 0.25 * (10700 - now) }, lift];
  return [lift];
}

export const wool: Scene<{ swell: Frames[]; puffs: Frames; flail: Frames; tuft: Frames; puff: Frames; fall: Frames; crash: Frames; rise: Frames; bare: Frames }> = {
  from: SWELLS,
  route,
  home: 0,
  ms: STANDS + 60,
  opens: 1960,
  arrives: STANDS,
  film: {
    name: "cotton",
    pace: [
      [1300, 0],
      [3590, 2.29],
    ],
  },
  async load() {
    const [pack, shorn, shared] = await Promise.all([loadPack("sheep-act"), loadPack("shorn"), loadShared()]);
    const [puffs, flail, ...swell] = openLater(pack.puff, pack.flail, pack.swell0, pack.swell1, pack.swell2, pack.swell3);
    const [fall, crash, rise, bare] = openLater(shorn.fall, shorn.crash, shorn.rise, shorn.shadow);
    return { swell, puffs, flail, fall, crash, rise, bare, tuft: shared.tuft, puff: shared.puff };
  },
  draw(g, t, cast, home, show, film) {
    const { body } = show;
    // Once it is off the ground, it comes at the player. The map stays where it is.
    const unit = home.size / ANIMAL_SIZE;
    const ends = floating(body.momentAt(BURSTS));
    const aim = { x: home.x + ends.x * unit, y: home.y + ends.y * unit };
    let leaves = body.starts;
    while (leaves < SWELLS && !isUp(body.momentAt(leaves))) leaves += 20;
    const near = part(t, leaves, CLOSE_BY);
    const most = NEAR.size / home.size;
    const scale = most ** near;
    const moved = most === 1 ? 1 : (scale - 1) / (most - 1);
    const place: Spot = {
      x: lerp(aim.x, NEAR.x, moved) + (home.x - aim.x) * scale,
      y: lerp(aim.y, NEAR.y, moved) + (home.y - aim.y) * scale,
      size: home.size * scale,
    };
    const at = NEAR;
    if (t < BURSTS + 75) {
      const moment = body.momentAt(t);
      show.onMap(() => body.shadow((isUp(moment) ? floating(moment).up : 0) + 110 * near, home, flopped(moment)));
      const paddle = Math.round((body.momentAt(SWELLS) - PADDLES.from) / STEP) % STARTS_AT;
      const swell = cast.swell[paddle];
      if (t < SWELLS || !swell?.length) {
        if (cast.flail.length) body.sharpen({ puff: shotsOf(cast.puffs), flail: shotsOf(cast.flail) });
        body.act(t, place, { shade: 0 });
      } else {
        // Still the same paddling and swaying in the air
        const { x, y, lean, grow } = floating(moment);
        const strain = part(t, SWELLS, BURSTS);
        const spot: Spot = {
          x: place.x + (x + 1.1 * Math.sin(t * 0.13) * strain) * unit * scale,
          y: place.y + (y + 0.8 * Math.cos(t * 0.11) * strain) * unit * scale,
          size: place.size * (1 + grow) * (1 + 0.018 * Math.sin(t * 0.09) * strain),
        };
        animal(g, swell, (t - SWELLS) / (BURSTS - SWELLS), spot, { lean, squash: 0.03 * Math.sin(t * 0.05) * strain });
      }
      // A few tufts come loose first.
      for (let i = 0; i < 9; i++) {
        const k = clamp((t - 930 - i * 42) / 520);
        if (k <= 0 || k >= 1) continue;
        const way = random(i + 3) * TAU;
        const [x, y] = [at.x + Math.cos(way) * at.size * (0.42 + 0.35 * easeOut(k)), at.y - at.size * 0.05 + Math.sin(way) * at.size * (0.34 + 0.3 * easeOut(k))];
        tuft(g, cast.tuft, i, x, y, (16 + 16 * random(i)) * (0.5 + k), (1 - k) * 0.95, way + k * 2);
      }
    }
    if (t >= BURSTS && t < BURSTS + 60) show.shake(9);
    if (t >= RETURNS && t < STANDS) {
      // It comes down on its belly, and gets up again.
      const down = part(t, LANDS - 60, LANDS) * (1 - part(t, RISES + 40, STANDS - 40));
      landOnPage(g, t, { from: RETURNS, lands: LANDS, home: show.camp(), puff: cast.puff, shake: show.shake, shade: cast.bare[0], lying: { shade: cast.bare[1], down }, fire: CAMPFIRE }, (spot, pose) => {
        if (t < LANDS) spinning(g, cast.fall, (t - RETURNS) / 420, { ...spot, y: spot.y + (FLOP / ANIMAL_SIZE) * spot.size * clamp((t - RETURNS) / (LANDS - RETURNS)) ** 3 }, pose);
        else if (t < RISES) spinning(g, cast.crash, (t - LANDS) / 700, spot, pose);
        else animal(g, cast.rise, part(t, RISES, STANDS), spot);
      });
    }
    if (film) drawFilm(g, film, 0, 0, 1 - part(t, 3260, 3620));
    // Loose tufts are thrown out with the burst, some close to the player, and then float down.
    for (let i = 0; i < 20; i++) {
      const k = (t - BURSTS - 20 - random(i) * 160) / 1000;
      if (k <= 0) continue;
      const isClose = i % 4 === 0;
      const life = isClose ? 1.2 : 1.9 + 0.7 * random(i + 8);
      if (k > life) continue;
      const way = i * 2.4 + random(i + 7);
      const far = 50 + ((isClose ? 620 : 430) * (0.6 + 0.7 * random(i + 4)) * (1 - Math.exp(-k * 3.4))) / 3.4;
      const x = at.x + Math.cos(way) * far + 18 * Math.sin(k * 2.6 + i);
      const y = at.y + Math.sin(way) * (50 + (far - 50) * 1.35) + 34 * k * k + 20 * k;
      tuft(g, cast.tuft, i, x, y, (isClose ? 150 : 40 + 46 * random(i + 2)) * (0.55 + 0.6 * easeOut(clamp(k * 2))), Math.min(1, (life - k) * 1.8) * (isClose ? 0.9 : 1), way + k * (random(i) - 0.5) * 2.4);
    }
  },
};
