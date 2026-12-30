import type { AnimalName } from "@/components/player/crew/crew";
import { BREAKS, ENTERS, FALLS, LEAVES } from "@/components/player/entrances/pit";
import { GONE, IGNITES, JUMPS, LANDS, LIFTS } from "@/components/player/entrances/launch";
import { BURNS, BURNS_MS, fromMapTime, GUST, LETS_GO, RETURNS, SLAPS } from "@/components/player/entrances/trail";
import { LOCK } from "@/components/player/entrances/vault";
import { BURSTS, LANDS as DROPS } from "@/components/player/entrances/wool";
import { vibrate } from "@/components/quest/vibrate";

/*
 * What the entrances feel like: the phone shakes along with what happens on screen.
 */

/** Bursts and breaks in milliseconds. It starts at a moment of the scene and replaces the one before. */
type Cue = [at: number, ...pattern: number[]];

/** The same burst over and over, for about this long */
const bursts = (ms: number, on: number, off: number) => Array.from({ length: Math.round(ms / (on + off)) }, () => [on, off]).flat();
/** Bursts that get longer and closer together, for about this long */
const growing = (ms: number) => {
  const pattern: number[] = [];
  for (let at = 0; at < ms; ) {
    const k = at / ms;
    const pair = [Math.round(16 + 26 * k), Math.round(84 - 66 * k)];
    pattern.push(...pair);
    at += pair[0] + pair[1];
  }
  return pattern;
};
/** The same burst at even moments */
const every = (from: number, gap: number, count: number, ...pattern: number[]) => Array.from({ length: count }, (_, i): Cue => [from + i * gap, ...pattern]);

const CUES: Record<AnimalName, Cue[]> = {
  // The bulb lights up and overheats. It cracks three times and explodes, and the glass rains down.
  fox: [[60, 25], [640, ...bursts(240, 12, 48)], [900, 45, 30, ...bursts(150, 16, 26)], [1200, 60, 25, ...bursts(110, 20, 18)], [1410, ...bursts(200, 34, 10)], [1640, 300, 40, 30, 60, 20, 80, 15, 110, 12]],
  // The toss, the dive into the keyhole, every pin that clicks up, the steel balls that roll in, and the way out.
  hedgehog: [
    [LOCK.leaves, 30],
    [LOCK.dives, ...bursts(560, 8, 34)],
    [LOCK.enters, 60],
    ...LOCK.pins.map((at): Cue => [at, 26, 16, 12]),
    [LOCK.turns, ...bursts(400, 14, 22)],
    [LOCK.opens, 110],
    [LOCK.out, ...bursts(240, 20, 24)],
  ],
  // It pushes off and thumps into the dirt, which crumbles. The fall gets faster and faster, with a moment of nothing
  // before the camera smashes through the bottom, and the last lumps drop.
  squirrel: [
    [LEAVES, 28],
    [ENTERS, 70, 35, 30, 45, 22, 60, 16],
    [FALLS, ...growing(BREAKS - FALLS - 90)],
    [BREAKS, 240, 35, 60, 40, 42, 55, 32, 75, 24, 100, 18],
  ],
  // It holds its breath, bursts, its wool blows away, and it drops onto the question page.
  sheep: [[900, ...bursts(430, 16, 30)], [BURSTS, 220], [1600, ...bursts(500, 15, 60)], [DROPS, 90, 60, 25]],
  // The wind takes the map, brings it back, and slaps it onto the screen. Footsteps follow the path, two strokes draw the X, and it burns.
  bear: [
    [GUST, ...bursts(300, 8, 40)],
    [LETS_GO, 35],
    [RETURNS, ...bursts(480, 8, 36)],
    [SLAPS, 180],
    ...every(fromMapTime(0.95), 214, 8, 22),
    [fromMapTime(2.97), 90],
    [fromMapTime(3.17), 150],
    [BURNS, ...bursts(BURNS_MS * 0.8, 9, 34)],
  ],
  // The rabbit jumps, its engine starts, it blasts off, its smoke spreads, and it lands.
  rabbit: [[JUMPS, 20], [IGNITES, ...bursts(460, 28, 32)], [LIFTS, ...bursts(1300, 62, 14)], [GONE, ...bursts(420, 34, 36), ...bursts(180, 16, 54)], [LANDS, 90]],
};

export const rumbleAtTap = () => vibrate([18]);

/** Plays what belongs to the part of the scene between two frames. */
export function rumbleBetween(name: AnimalName, before: number, now: number) {
  const cue = CUES[name].findLast(([at]) => at >= before && at < now);
  if (cue) vibrate(cue.slice(1));
}
