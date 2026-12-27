/*
 * Opening a camp: how the tap, the router and the question page tell each other what is going on. The entrance itself
 * is in player/entrances.
 */

interface Entrance {
  /** Calls back once the next page may take the place of the map. */
  whenCovered: (go: () => void) => void;
  /** The question is there. */
  open: () => void;
}

let entrance: Entrance | null = null;

export function setEntrance(next: Entrance | null) {
  entrance = next;
}

/** Whether a camp is opening already */
export const isOpening = () => entrance !== null;

/** Opens the next page when the entrance is ready for it. False if none is playing. */
export function goWhenCovered(go: () => void): boolean {
  entrance?.whenCovered(go);
  return entrance !== null;
}

/** Where an element rests, whatever it is animating from. */
export function getRestingMiddle(element: HTMLElement) {
  let [x, y] = [element.offsetWidth / 2 - window.scrollX, element.offsetHeight / 2 - window.scrollY];
  for (let part: HTMLElement | null = element; part; part = part.offsetParent as HTMLElement | null) {
    x += part.offsetLeft;
    y += part.offsetTop;
  }
  return { x, y };
}

/** The next page has something to show. Safe to call at any time. */
export function land() {
  entrance?.open();
}

/** Goes on by then if the page still has nothing to show. */
export function landWithin(ms: number) {
  const current = entrance;
  window.setTimeout(() => {
    if (entrance === current) land();
  }, ms);
}
