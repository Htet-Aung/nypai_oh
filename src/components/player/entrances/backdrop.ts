/*
 * Keeps the page that was tapped in view while the question opens underneath it. The router takes the old page away as
 * soon as the new one is there. This holds on to it instead, so nobody sees the swap. It never leaves the document, so
 * the phone doesn't have to lay it out and draw it again.
 */

export interface Backdrop {
  page: HTMLElement;
  /** Whether the router is done with the page, so it only stays because of this */
  isHeld: () => boolean;
  /** Lets go of it, which shows the question. */
  drop: () => void;
}

export function keepBackdrop(): Backdrop | null {
  const page = document.querySelector<HTMLElement>(".dq-stage");
  const parent = page?.parentElement;
  if (!page || !parent) return null;
  const { scrollY } = window;
  let isHeld = false;
  // Covers the one on the prototype, for this element only.
  parent.removeChild = <T extends Node>(child: T): T => {
    if (child !== (page as Node)) return Node.prototype.removeChild.call(parent, child) as T;
    Reflect.deleteProperty(parent, "removeChild");
    isHeld = true;
    page.classList.replace("dq-stage", "dq-backdrop");
    page.setAttribute("aria-hidden", "true");
    page.style.top = `${-scrollY}px`;
    // The bar at the top was stuck to the screen. From here on it stays at that spot of the page.
    const bar = page.querySelector("header");
    if (bar && scrollY) Object.assign(bar.style, { position: "relative", top: `${scrollY}px` });
    return child;
  };
  return {
    page,
    isHeld: () => isHeld,
    drop() {
      Reflect.deleteProperty(parent, "removeChild");
      if (isHeld) {
        page.remove();
        return;
      }
      page.getAnimations().forEach((animation) => animation.cancel());
      for (const property of ["transform-origin", "clip-path", "pointer-events", "will-change"]) page.style.removeProperty(property);
    },
  };
}
