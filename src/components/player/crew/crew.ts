import type { ClayIconName } from "@/components/quest/ClayIcons";

/* The forest crew: the animal that lives at each booth's camp. */

export type AnimalName = "fox" | "hedgehog" | "squirrel" | "sheep" | "bear" | "rabbit";
/** "shorn" is the sheep on its question page, after its wool has burst. "pond" is the lake, where a fish leaps out now and then. */
export type ActorName = AnimalName | "shorn" | "owl" | "pond";

const ANIMALS: Partial<Record<ClayIconName, AnimalName>> = {
  robot: "fox",
  shield: "hedgehog",
  coins: "squirrel",
  cloud: "sheep",
  compass: "bear",
  rocket: "rabbit",
};

export const getAnimal = (icon: ClayIconName): AnimalName | undefined => ANIMALS[icon];

/** The camps are part of the painted map, so each animal has a fixed spot there (see WIDE_SPOTS in forest-trail.ts). */
export const CREW_ORDER: AnimalName[] = ["fox", "hedgehog", "squirrel", "sheep", "bear", "rabbit"];

/** The spot of each booth on the painted map. Null if a booth has no camp there, or two share one. */
export function getCrewSpots(icons: ClayIconName[]): number[] | null {
  const spots = icons.map((icon) => {
    const animal = getAnimal(icon);
    return animal ? CREW_ORDER.indexOf(animal) + 1 : 0;
  });
  return spots.length > 0 && spots.every(Boolean) && new Set(spots).size === spots.length ? spots : null;
}

export const CREW_MAP = "/forest/map.webp?2";
/** Only the ground around one camp, 448 pixels wide, for its question page. The whole map there made the page appear late. */
export const campPicture = (name: AnimalName) => `/forest/camp-${name}.webp?1`;
/** The size of an animal on the map, and how far its middle is above the middle of its camp */
export const ANIMAL_SIZE = 138;
export const ANIMAL_UP = 56;
/** Where the campfire is, from the middle of the camp */
export const FIRE = { x: 88, y: 6 };
/** On its question page the sheep stands this much further from the middle of its camp, or it would be inside the wall of its house. */
export const SHEEP_STEP = { x: 16, y: 21 };
