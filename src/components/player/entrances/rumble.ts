import { dropAt, N } from "@/components/player/entrances/coins";
import { LAND } from "@/components/player/entrances/rocket";
import { vibrate } from "@/components/quest/vibrate";
import type { ClayIconName } from "@/components/quest/ClayIcons";

/*
 * What the entrances feel like: the phone shakes along with what happens on screen.
 */

/** Bursts and breaks in milliseconds. It starts at a moment of the scene, in seconds, and replaces the one before. */
type Cue = [at: number, ...pattern: number[]];

/** The same burst over and over, for about this long */
const bursts = (ms: number, on: number, off: number) => Array.from({ length: Math.round(ms / (on + off)) }, () => [on, off]).flat();
/** The same burst at even moments */
const every = (from: number, gap: number, count: number, ...pattern: number[]) => Array.from({ length: count }, (_, i): Cue => [from + i * gap, ...pattern]);

const CUES: Partial<Record<ClayIconName, Cue[]>> = {
  // A coin is tossed and paid, and then every block comes down with one heavy blow. The chain turns to gold link by link.
  coins: [[0.1, 15], [0.5, 25], ...every(dropAt(0), dropAt(1) - dropAt(0), N, 130), ...every(2.24, 0.09, 4, 18), [2.6, ...bursts(450, 16, 34)], [3.48, 30, 40, 45]],
  // An alarm, the doors slam shut, the lock turns, the scan passes, and the doors grind open.
  shield: [[0.15, 70, 60, 70, 60, 70], [0.8, 240], [1.18, 15, 65, 15, 65, 15, 65, 15, 65, 35], [1.95, 25, 45, 60], [2.1, 15, 45, 15, 45, 15], [2.35, ...bursts(680, 26, 18)], [3.28, 35]],
  // A heartbeat while the network grows, a spark for each signal that runs through it, and a dive into it.
  robot: [[0.6, 40, 80, 25], [1.02, 40, 80, 25], ...every(1.35, 0.24, 4, 18, 28, 18, 28, 45), [2.35, 15, 65, 20, 55, 26, 44, 34, 34, 44, 24, 60, 14, 90], [3.12, 30]],
  // The bits stream up faster and faster, the cloud bursts, and they rain down again.
  cloud: [[0.4, ...bursts(450, 15, 60)], [0.85, ...bursts(450, 17, 38)], [1.3, ...bursts(450, 22, 20)], [1.8, 200], [2.2, ...bursts(400, 18, 32)], [2.6, ...bursts(500, 15, 70)], [3.15, 35]],
  // The map rolls open, footsteps follow the path, two strokes draw the X, and the paper crackles as it burns.
  compass: [
    [0.35, ...bursts(420, 15, 20)],
    ...every(0.95, 0.24, 8, 22),
    [2.97, 90],
    [3.17, 150],
    [3.5, 15, 70, 25, 40, 15, 95, 30, 55, 15, 35, 20, 80, 35, 45, 15, 60, 25],
    [4.3, ...bursts(300, 20, 40), ...bursts(320, 35, 20)],
    [5.25, 35],
  ],
  // The engine starts, the rocket goes by, its smoke spreads, and it lands.
  rocket: [[0, ...bursts(650, 28, 32)], [0.65, ...bursts(1450, 62, 14)], [2.1, ...bursts(420, 34, 36), ...bursts(420, 16, 54)], [LAND[1], 80]],
};

/** At the tap. The rocket makes the ground tremble until it is ready. */
export const rumbleAtTap = (icon: ClayIconName) => vibrate(icon === "rocket" ? bursts(2600, 22, 38) : [18]);

/** Plays what belongs to the part of the scene between two frames. */
export function rumbleBetween(icon: ClayIconName, before: number, now: number) {
  const cue = CUES[icon]?.findLast(([at]) => at >= before && at < now);
  if (cue) vibrate(cue.slice(1));
}
