"use client";

import {
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepBackdrop, type Backdrop } from "@/components/player/entrances/backdrop";
import { goWhenCovered, land, landWithin } from "@/components/quest/camp-flight";

/**
 * Page transitions for the visitor side.
 *
 * Every navigation has a "kind". The current page plays an exit animation
 * (set via `html[data-dq-exit]`), then the route changes, and the next page's
 * <QuestStage> plays the matching enter animation.
 *
 *   dive  → straight into the tapped booth (hub → question), see camp-flight.ts
 *   back  → the question shrinks away, then the camera pulls out from that booth (question → hub)
 *   drop  → bouncy drop      (finish → results, start quest)
 *   warp  → circle reveal from the tap point (join → quest)
 *   flip  → 3D page flip     (results ↔ party arena)
 *   fade  → quiet fallback
 */
export type NavKind = "dive" | "back" | "drop" | "warp" | "flip" | "fade";

const ENTER_KEY = "dq_enter";
const WARP_KEY = "dq_warp_origin";
const BOOTH_KEY = "dq_last_booth";

const EXIT_MS: Record<NavKind, number> = {
  dive: 110,
  back: 130,
  drop: 180,
  warp: 160,
  flip: 160,
  fade: 110,
};

/** A page that still has not opened by now is loaded from scratch. */
const STUCK_MS = 5000;
/** The blur clears by itself if the page is this slow to show its content. */
const LAND_BY_MS = 2500;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function rememberEnter(kind: NavKind, origin?: { x: number; y: number }) {
  try {
    window.sessionStorage.setItem(ENTER_KEY, kind);
    if (origin) {
      window.sessionStorage.setItem(WARP_KEY, `${Math.round(origin.x)}px,${Math.round(origin.y)}px`);
    }
  } catch {
    // Storage can be unavailable in private mode; transitions just fall back to none.
  }
}

export function rememberLastBooth(assignmentId: string) {
  try {
    window.sessionStorage.setItem(BOOTH_KEY, assignmentId);
  } catch {
    // The map falls back to a plain transition.
  }
}

export function getLastBoothId(): string | null {
  try {
    return window.sessionStorage.getItem(BOOTH_KEY);
  } catch {
    return null;
  }
}

type Spot = { x: number; y: number };

/** The page that is being left for the map. It shrinks away by itself, and only then the map comes into view. */
let leaving: { backdrop: Backdrop; surround: HTMLElement; since: number } | null = null;
const LEAVE_MS = 230;
/** The map fades in over the last bit of that. */
const OVERLAP_MS = 70;
const READY_BY_MS = 300;
/** The dark around the question, as part of the longest side of the screen. Enough to fill the screen when the question is at its smallest. */
const SURROUND = 0.6;
/** How small the question gets while it fades */
const LEAVE_SCALE = 0.55;
/** Taps on the map count again once it stands still. Until then a second tap on "back" would hit the camp it zooms out from. */
const PULL_OUT_MS = 800;

const getCenter = (element: Element): Spot => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

function dropLeaving() {
  leaving?.surround.remove();
  leaving?.backdrop.drop();
  leaving = null;
}

/**
 * Darkness around what is on the screen, so the page goes on past its edges when it gets smaller. It lies outside of the
 * screen until then. It also covers the rest of a long page.
 */
function surroundPage(page: HTMLElement, { left, top }: DOMRect, reach: number): HTMLElement {
  const surround = document.createElement("div");
  surround.className = "dq-surround";
  Object.assign(surround.style, {
    left: `${-left}px`,
    top: `${-top}px`,
    width: `${window.innerWidth}px`,
    height: `${window.innerHeight}px`,
    boxShadow: `0 0 0 ${reach}px var(--color-night-900)`,
  });
  const blur = surround.appendChild(document.createElement("div"));
  page.append(surround);
  blur.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LEAVE_MS * 0.45, easing: "ease-out", fill: "forwards" });
  return surround;
}

/** Shrinks the page to the middle of the screen, with darkness all around it. Done once that is on the screen. */
async function shrinkPage() {
  dropLeaving();
  const backdrop = keepBackdrop();
  if (!backdrop) return;
  const { page } = backdrop;
  const rect = page.getBoundingClientRect();
  const { left, top, right, bottom } = rect;
  const { innerWidth, innerHeight } = window;
  const reach = Math.ceil(Math.max(innerWidth, innerHeight) * SURROUND);
  const cut = [-top, right - innerWidth, bottom - innerHeight, -left].map((by) => `${(by - reach).toFixed(1)}px`).join(" ");
  // A fixed cut where the darkness ends, so the graphics chip can do the rest while the browser is busy with the map.
  Object.assign(page.style, { clipPath: `inset(${cut})`, pointerEvents: "none", willChange: "transform, opacity" });
  page.style.transformOrigin = `${innerWidth / 2 - left}px ${innerHeight * 0.45 - top}px`;
  const leave = { backdrop, surround: surroundPage(page, rect, reach), since: performance.now() };
  leaving = leave;
  const shrink = page.animate(
    [
      { opacity: 1, transform: "scale(1)" },
      { opacity: 0, transform: `scale(${LEAVE_SCALE})` },
    ],
    { duration: LEAVE_MS, easing: "cubic-bezier(0.4, 0, 0.9, 0.7)", fill: "forwards" }
  );
  shrink.onfinish = () => {
    // Without the map yet, it stays out of sight until that is there.
    if (leaving === leave && backdrop.isHeld()) dropLeaving();
  };
  // Taking the next page in keeps the phone busy, so that waits for the first frame.
  await Promise.race([shrink.ready, new Promise((resolve) => window.setTimeout(resolve, READY_BY_MS))]).catch(() => undefined);
  leave.since = performance.now();
}

/** The map is there. Returns how long it still has to wait for the old page to be gone. */
function finishLeaving(): number {
  if (!leaving?.backdrop.isHeld()) {
    dropLeaving();
    return 0;
  }
  const left = LEAVE_MS - (performance.now() - leaving.since);
  if (left <= 0) dropLeaving();
  return Math.max(0, left - OVERLAP_MS);
}

/** Taps do nothing on this page for a while. */
function ignoreTaps(stage: HTMLElement, ms: number) {
  const ignore = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  stage.addEventListener("click", ignore, true);
  window.setTimeout(() => stage.removeEventListener("click", ignore, true), ms);
}

/** Points the stage's zoom at a spot given in viewport coordinates. */
function aimZoom(stage: HTMLElement, x: number, y: number) {
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty("--zx", `${Math.round(x - rect.left)}px`);
  stage.style.setProperty("--zy", `${Math.round(y - rect.top)}px`);
}

/** Scrolls the map to the booth the player just left and zooms out from there, or from its row in the list. */
function aimAtLastBooth(stage: HTMLElement): boolean {
  const id = getLastBoothId();
  // Only the map or the list is in view.
  const node = id ? stage.querySelector(`.dq-view:not(.dq-view-off) [data-booth-node="${CSS.escape(id)}"]`) : null;
  if (!node) return false;
  // The list opens there by itself (see ListOwl).
  if (!node.matches("[data-camp-character]")) node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" as ScrollBehavior });
  const at = getCenter(node.querySelector("[data-camp-character]") ?? node);
  aimZoom(stage, at.x, at.y);
  return true;
}

let exitSafetyTimer: ReturnType<typeof setTimeout> | null = null;

function clearExit() {
  if (typeof document === "undefined") return;
  delete document.documentElement.dataset.dqExit;
  if (exitSafetyTimer) {
    clearTimeout(exitSafetyTimer);
    exitSafetyTimer = null;
  }
}
// Going back with the button of the browser, the player doesn't want the page anymore that was still opening.
if (typeof window !== "undefined") window.addEventListener("popstate", clearExit);

export interface QuestNavOptions {
  replace?: boolean;
  origin?: { x: number; y: number };
}

export function useQuestNav() {
  const router = useRouter();
  const busyRef = useRef(false);

  return useCallback(
    (href: string, kind: NavKind = "fade", options: QuestNavOptions = {}) => {
      if (busyRef.current) return;
      busyRef.current = true;
      window.setTimeout(() => {
        busyRef.current = false;
      }, 450);

      rememberEnter(kind, options.origin);
      // Coming back to the map, the stage picks the scroll position itself.
      const scroll = kind !== "back";
      const go = () => (options.replace ? router.replace(href, { scroll }) : router.push(href, { scroll }));

      if (prefersReducedMotion()) {
        go();
        return;
      }

      router.prefetch(href);
      const stage = document.querySelector<HTMLElement>(".dq-stage");
      if (kind === "dive" && stage && options.origin) aimZoom(stage, options.origin.x, options.origin.y);
      // A camp with a big entrance covers the map by itself.
      const isCovering = kind === "dive" && goWhenCovered(go);
      const isLeaving = kind === "back" ? shrinkPage() : null;
      if (!isCovering) document.documentElement.dataset.dqExit = kind;
      if (exitSafetyTimer) clearTimeout(exitSafetyTimer);
      exitSafetyTimer = setTimeout(() => {
        const target = new URL(href, window.location.href);
        // Offline, or already there: just bring the page back.
        if (!navigator.onLine || target.pathname === window.location.pathname) {
          clearExit();
          dropLeaving();
          land();
          return;
        }
        // A tab left open while the app was updated can't open new pages by itself. A full load can.
        if (options.replace) window.location.replace(target.href);
        else window.location.assign(target.href);
      }, STUCK_MS);
      if (isCovering) return;
      const leave = () => void window.setTimeout(go, EXIT_MS[kind]);
      if (isLeaving) void isLeaving.then(leave);
      else leave();
    },
    [router]
  );
}

/**
 * Wraps a page. Reads the pending enter kind before first paint so the new
 * page animates in, and clears the exit flag left by the previous page.
 * On a fresh page load there is no pending kind, so nothing animates.
 */
export function QuestStage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    clearExit();
    if (!el) return;
    let kind: string | null = null;
    let origin: string | null = null;
    try {
      kind = window.sessionStorage.getItem(ENTER_KEY);
      origin = window.sessionStorage.getItem(WARP_KEY);
      window.sessionStorage.removeItem(ENTER_KEY);
      window.sessionStorage.removeItem(WARP_KEY);
    } catch {
      kind = null;
    }
    // The question page lands the icon once its content is there.
    if (kind === "dive") landWithin(LAND_BY_MS);
    if (kind !== "back") dropLeaving();
    if (!kind) return;
    if (kind === "warp" && origin) {
      const [x, y] = origin.split(",");
      el.style.setProperty("--wx", x);
      el.style.setProperty("--wy", y);
    }
    if (kind === "back") {
      const wait = finishLeaving();
      el.style.setProperty("--wait", `${Math.round(wait)}ms`);
      ignoreTaps(el, wait + PULL_OUT_MS);
      if (aimAtLastBooth(el)) {
        el.dataset.enter = "zoom-out";
        return;
      }
    }
    el.dataset.enter = kind;
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  return (
    <>
      <div ref={ref} className="dq-stage">
        {children}
      </div>
      <div className="dq-veil" aria-hidden="true">
        <div className="dq-spinner" />
      </div>
    </>
  );
}

/** Drop-in replacement for next/link that plays a page transition. */
export const QuestLink = forwardRef<
  HTMLAnchorElement,
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
    kind?: NavKind;
    replace?: boolean;
  }
>(function QuestLink({ href, kind = "fade", replace, onClick, children, ...rest }, ref) {
  const nav = useQuestNav();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      rest.target === "_blank"
    ) {
      return;
    }
    event.preventDefault();
    const target = event.currentTarget.querySelector("[data-booth-node]") ?? event.currentTarget;
    const rect = target.getBoundingClientRect();
    const origin =
      kind === "dive"
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: event.clientX, y: event.clientY };
    nav(href, kind, { replace, origin });
  };

  return (
    <Link ref={ref} href={href} replace={replace} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
});
