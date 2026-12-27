import type { MouseEvent } from "react";
import { playEntrance, prepareEntrances } from "@/components/player/entrances";
import { prepareFilm } from "@/components/player/entrances/film";
import { isOpening } from "@/components/quest/camp-flight";
import { CAMP_MODELS, prepareCampModel } from "@/components/quest/camp-model";
import type { ClayIconName } from "@/components/quest/ClayIcons";

/* What happens when the player taps a camp */

const getCharacter = (link: Element) => link.querySelector<HTMLElement>("[data-camp-character]");

/** The middle of a camp's icon on screen */
export function getMiddle(link: Element) {
  const rect = (getCharacter(link) ?? link).getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Takes over a tap on a camp's link and plays its entrance. False if the link should just open as usual. */
export function openCamp(event: MouseEvent<HTMLAnchorElement>, { icon }: { icon: ClayIconName }): boolean {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const character = getCharacter(event.currentTarget);
  if (!character) return false;
  if (isOpening()) {
    event.preventDefault();
    return false;
  }
  if (!playEntrance(character, icon)) return false;
  event.preventDefault();
  return true;
}

const PREPARE_AFTER_MS = 1200;
const PREPARE_EVERY_MS = 150;

/** Builds the 3D models one by one while nothing else is going on, so a tap doesn't have to wait. Returns its cleanup. */
export function prepareCamps(): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
  // Takes the longest to load, so it goes first.
  void prepareFilm();
  const timers = CAMP_MODELS.map((icon, i) => window.setTimeout(() => prepareCampModel(icon), PREPARE_AFTER_MS + i * PREPARE_EVERY_MS));
  timers.push(window.setTimeout(prepareEntrances, PREPARE_AFTER_MS + timers.length * PREPARE_EVERY_MS));
  return () => timers.forEach((timer) => window.clearTimeout(timer));
}
