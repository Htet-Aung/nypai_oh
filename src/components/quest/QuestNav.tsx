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
import { goWhenCovered, land, landWithin } from "@/components/quest/camp-flight";

/**
 * Page transitions for the visitor side.
 *
 * Every navigation has a "kind". The current page plays an exit animation
 * (set via `html[data-dq-exit]`), then the route changes, and the next page's
 * <QuestStage> plays the matching enter animation.
 *
 *   dive  → straight into the tapped booth (hub → question), see camp-flight.ts
 *   back  → camera pulls out from that booth  (question → hub)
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
  back: 200,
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

/** Points the stage's zoom at a spot given in viewport coordinates. */
function aimZoom(stage: HTMLElement, x: number, y: number) {
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty("--zx", `${Math.round(x - rect.left)}px`);
  stage.style.setProperty("--zy", `${Math.round(y - rect.top)}px`);
}

/** Scrolls the map to the booth the player just left and zooms from there. */
function aimAtLastBooth(stage: HTMLElement): boolean {
  const id = getLastBoothId();
  const node = id ? stage.querySelector(`[data-booth-node="${CSS.escape(id)}"]`) : null;
  if (!node) return false;
  node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" as ScrollBehavior });
  const rect = node.getBoundingClientRect();
  aimZoom(stage, rect.left + rect.width / 2, rect.top + rect.height / 2);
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
      if (!isCovering) document.documentElement.dataset.dqExit = kind;
      if (exitSafetyTimer) clearTimeout(exitSafetyTimer);
      exitSafetyTimer = setTimeout(() => {
        const target = new URL(href, window.location.href);
        // Offline, or already there: just bring the page back.
        if (!navigator.onLine || target.pathname === window.location.pathname) {
          clearExit();
          land();
          return;
        }
        // A tab left open while the app was updated can't open new pages by itself. A full load can.
        if (options.replace) window.location.replace(target.href);
        else window.location.assign(target.href);
      }, STUCK_MS);
      if (!isCovering) window.setTimeout(go, EXIT_MS[kind]);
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
    if (!kind) return;
    if (kind === "warp" && origin) {
      const [x, y] = origin.split(",");
      el.style.setProperty("--wx", x);
      el.style.setProperty("--wy", y);
    }
    if (kind === "back" && aimAtLastBooth(el)) {
      el.dataset.enter = "zoom-out";
      return;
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
