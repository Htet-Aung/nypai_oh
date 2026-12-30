import type { MouseEvent } from "react";
import { playEntrance, prepareEntrances } from "@/components/player/entrances";
import { isOpening } from "@/components/quest/camp-flight";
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

const PREPARE_AFTER_MS = 2500;

/** Loads the entrances while nothing else is going on, the ones of these camps first to last. Returns its cleanup. */
export function prepareCamps(icons: ClayIconName[]): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
  let isOver = false;
  // What didn't load is tried again at the tap.
  const timer = window.setTimeout(() => void prepareEntrances(icons, () => isOver).catch(() => undefined), PREPARE_AFTER_MS);
  return () => {
    isOver = true;
    window.clearTimeout(timer);
  };
}
