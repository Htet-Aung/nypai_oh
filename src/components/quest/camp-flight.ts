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
  if (next) for (const listener of [...listeners]) listener();
}

const listeners = new Set<() => void>();
/** Calls back whenever a camp begins to open. Returns a way to stop that. */
export function onOpening(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether a camp is opening already */
export const isOpening = () => entrance !== null;

/** Opens the next page when the entrance is ready for it. False if none is playing. */
export function goWhenCovered(go: () => void): boolean {
  entrance?.whenCovered(go);
  return entrance !== null;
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
