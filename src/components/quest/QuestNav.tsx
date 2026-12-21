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

/**
 * Page transitions for the visitor side.
 *
 * Every navigation has a "kind". The current page plays an exit animation
 * (set via `html[data-dq-exit]`), then the route changes, and the next page's
 * <QuestStage> plays the matching enter animation.
 *
 *   dive  → zoom into a booth (hub → question)
 *   back  → card swipe back  (question → hub)
 *   drop  → bouncy drop      (finish → results, start quest)
 *   warp  → circle reveal from the tap point (join → quest)
 *   flip  → 3D page flip     (results ↔ party arena)
 *   fade  → quiet fallback
 */
export type NavKind = "dive" | "back" | "drop" | "warp" | "flip" | "fade";

const ENTER_KEY = "dq_enter";
const WARP_KEY = "dq_warp_origin";

const EXIT_MS: Record<NavKind, number> = {
  dive: 280,
  back: 280,
  drop: 400,
  warp: 300,
  flip: 300,
  fade: 200,
};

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
      }, 1200);

      rememberEnter(kind, options.origin);
      const go = () => (options.replace ? router.replace(href) : router.push(href));

      if (prefersReducedMotion()) {
        go();
        return;
      }

      router.prefetch(href);
      document.documentElement.dataset.dqExit = kind;
      // If the route never changes (same URL, network error), bring the page back.
      if (exitSafetyTimer) clearTimeout(exitSafetyTimer);
      exitSafetyTimer = setTimeout(clearExit, 6000);
      window.setTimeout(go, EXIT_MS[kind]);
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
    if (!kind) return;
    if (kind === "warp" && origin) {
      const [x, y] = origin.split(",");
      el.style.setProperty("--wx", x);
      el.style.setProperty("--wy", y);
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
    nav(href, kind, { replace, origin: { x: event.clientX, y: event.clientY } });
  };

  return (
    <Link ref={ref} href={href} replace={replace} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
});
