import { ANIMAL_SIZE, FIRE } from "@/components/player/crew/crew";
import type { Point } from "@/components/player/forest-trail";

/*
 * What is in front of what on the painted map. The owl flies from camp to camp and only stands on open ground, so nothing
 * of the map itself is ever in front of it: only a campfire or an animal that is closer to the player.
 */

/** All of these are below zero, so the animals, the clouds and the signs stay in front of them. */
const LOWEST = -4000;
export const MAP_DEPTH = LOWEST - 1;
export const depthOf = (ground: number) => LOWEST + Math.round(ground);
/** In front of the animals, and behind the clouds */
const NEAREST = 2;

/** Where the feet of an animal are, from the middle of its camp, and how close to it the owl touches it */
const FEET = -4;
const REACH = ANIMAL_SIZE * 0.72;

/** How the owl is stacked when it stands here. It only changes where that makes a difference. */
export function owlDepth({ x, y }: Point, camps: Point[]): number {
  if (camps.some((camp) => Math.abs(x - camp.x) < REACH && y > camp.y + FEET && y < camp.y + ANIMAL_SIZE)) return NEAREST;
  const grounds = camps.map((camp) => camp.y + FIRE.y);
  return depthOf(Math.max(0, ...grounds.filter((ground) => ground <= y)));
}
