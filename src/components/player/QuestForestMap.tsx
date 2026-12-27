"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type RefObject,
} from "react";
import { getBoothStatus } from "@/components/player/BoothCard";
import { Cabin } from "@/components/player/Cabin";
import { CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCard, getCampLabel, ReturnSign } from "@/components/player/CampCard";
import { CampCharacter, SecurityCamera, useOnScreen } from "@/components/player/CampCharacter";
import { Campfire, ForestFloor } from "@/components/player/ForestScenery";
import {
  distanceToStop,
  planForest,
  pointOnTrail,
  stopToDistance,
  type Point,
} from "@/components/player/forest-trail";
import { formatClockTime } from "@/components/ui/format";
import { getMiddle, openCamp, prepareCamps } from "@/components/player/camp-greeting";
import { usePinchZoom } from "@/components/player/use-pinch-zoom";
import { hop, leaveFootprints } from "@/components/player/owl-walk";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { getLastBoothId, QuestLink, useQuestNav } from "@/components/quest/QuestNav";
import { vibrateForCheer } from "@/components/quest/vibrate";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

/** Where the owl sits in the window while the camera follows it. */
const OWL_IN_VIEW = 0.45;
const CAMP_WIDTH = 226;
const MAX_ZOOM = 1.6;
/** Further out than this, cards make way for name tags. */
const FAR_ZOOM = 0.72;
/** Letting go this close to normal size settles on it exactly. */
const SNAP_ZOOM = 0.09;
const SOLVED_KEY = "dq_map_solved";
/** The camera needs this long to pull out of a booth before the owl sets off. */
const ZOOM_OUT_MS = 800;
const CHEER_MS = 900;
/** A breath between closing the intro or the cup upgrade and the owl's first steps. */
const AFTER_WAIT_MS = 350;
const GLIDE_MS = 520;
const DOOR_MS = 950;
const FIREFLIES = [12, 84, 46, 90, 20, 70, 8, 58].map((x, i) => ({ x, delay: -(i * 1.7) % 6 }));

function CampSpot({
  assignment,
  index,
  point,
  isNext,
  isCelebrating,
  isFar,
  onVisit,
}: {
  assignment: PublicAssignmentSummaryDTO;
  index: number;
  point: Point;
  isNext: boolean;
  isCelebrating: boolean;
  /** Zoomed far out: a name tag instead of the card. */
  isFar: boolean;
  onVisit: (event: MouseEvent<HTMLAnchorElement>, href: string, courseCode: string) => void;
}) {
  const theme = getBoothTheme(assignment.courseCode);
  const status = getBoothStatus(assignment);
  const isSolved = status === "solved";
  const isLeft = index % 2 === 0;
  const { ref, isOnScreen, isFullyOnScreen } = useOnScreen<HTMLSpanElement>();
  const className = "absolute block -translate-x-1/2";
  const style = { left: point.x, top: point.y - 118, width: CAMP_WIDTH };
  const label = getCampLabel(assignment, index, isNext);

  const body = (
    <>
      <span ref={ref} data-booth-node={assignment.assignmentId} className="relative block h-[166px]">
        <CampGround courseCode={assignment.courseCode} accent={theme.accent} isMirrored={!isLeft} />
        <Campfire x={isLeft ? 196 : 30} y={122} isLit={isSolved || isNext} isActive={isOnScreen} />
        {theme.icon === "shield" ? <SecurityCamera isMirrored={!isLeft} isActive={isOnScreen} /> : null}
        {isNext ? <span aria-hidden="true" className="dq-spotlight" /> : null}
        {isCelebrating ? <span aria-hidden="true" className="dq-burst" /> : null}
        <span
          data-camp-character
          className={`absolute left-1/2 top-0 -ml-[62px] ${isCelebrating ? "dq-cheer" : isNext && isOnScreen ? "dq-float" : ""} ${
            status === "excluded" ? "opacity-60 grayscale" : ""
          }`}
          style={{ "--fd": "3.4s" } as CSSProperties}
        >
          <CampCharacter name={theme.icon} isActive={isOnScreen} />
        </span>
      </span>
      <CampCard assignment={assignment} isCelebrating={isCelebrating} className={`dq-camp-card relative mx-1 ${isFullyOnScreen && !isFar ? "" : "dq-camp-card-off"}`} />
      <span aria-hidden="true" className={`dq-camp-tag ${isFar ? "" : "dq-camp-tag-off"} ${isSolved ? "bg-mint text-[#032a1b]" : isNext ? "bg-gold text-[#3a2300]" : "bg-[#06141a] text-ink"}`}>
        {theme.tagline}
      </span>
    </>
  );

  if (status === "excluded") {
    return <div className={className} style={style} role="group" aria-label={label}>{body}</div>;
  }
  const href = `/play/questions/${assignment.assignmentId}`;
  return (
    <QuestLink href={href} kind="dive" onClick={(e) => onVisit(e, href, assignment.courseCode)} className={`${className} rounded-3xl`} style={style} aria-label={label}>
      {body}
    </QuestLink>
  );
}

function readSolved(): string[] | null {
  try {
    const raw = window.sessionStorage.getItem(SOLVED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The owl stands by the camp's building, away from the fire. */
function standingSide(stop: number): -1 | 1 {
  return stop > 0 && stop % 2 === 0 ? 1 : -1;
}

/** The owl gets onto the path over this much of it. */
const MERGE_PX = 130;

/** Keeps a scroll position within what the window can actually show. */
function clampScroll(box: HTMLElement, { x, y }: Point): Point {
  return {
    x: Math.min(box.scrollWidth - box.clientWidth, Math.max(0, x)),
    y: Math.min(box.scrollHeight - box.clientHeight, Math.max(0, y)),
  };
}

/** Lets a mouse drag the map around, the way a finger already can. */
function useMouseDrag(boxRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let last: Point | null = null;
    let moved = 0;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      last = { x: e.clientX, y: e.clientY };
      moved = 0;
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      moved += Math.hypot(e.clientX - last.x, e.clientY - last.y);
      box.scrollLeft -= e.clientX - last.x;
      box.scrollTop -= e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      last = null;
    };
    // Letting go after a drag shouldn't open the camp under the mouse.
    const click = (e: Event) => {
      if (moved > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
      moved = 0;
    };
    const dragStart = (e: Event) => e.preventDefault();
    box.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    box.addEventListener("click", click, true);
    box.addEventListener("dragstart", dragStart);
    return () => {
      box.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      box.removeEventListener("click", click, true);
      box.removeEventListener("dragstart", dragStart);
    };
  }, [boxRef]);
}

function easeInOut(t: number): number {
  return (1 - Math.cos(Math.PI * t)) / 2;
}

/**
 * Forest trail from base camp to the cabin, with the owl as the player's guide. Seen through a
 * window that scrolls on its own and fills whatever height the page has left.
 */
export const QuestForestMap = memo(function QuestForestMap({
  assignments,
  nextIdx,
  isAllDone,
  isFinishing,
  isWaiting,
  returnRoomLocation,
  returnByAt,
  onArrive,
}: {
  assignments: PublicAssignmentSummaryDTO[];
  nextIdx: number;
  isAllDone: boolean;
  /** The run is over: walk the owl into the cabin, then call onArrive. */
  isFinishing: boolean;
  /** Something covers the map (the intro or a cup upgrade): the owl stays put until it closes. */
  isWaiting: boolean;
  /** The cabin stands for the room everyone returns to. */
  returnRoomLocation: string;
  returnByAt: number | null;
  onArrive: () => void;
}) {
  const nav = useQuestNav();
  const count = assignments.length;
  const cabinStop = count + 1;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const sizerRef = useRef<HTMLDivElement | null>(null);
  const scalerRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(1);
  const glideRef = useRef<Animation | null>(null);
  const [isFar, setIsFar] = useState(false);
  const owlRef = useRef<HTMLDivElement | null>(null);
  const bobRef = useRef<HTMLDivElement | null>(null);
  const printsRef = useRef<HTMLDivElement | null>(null);
  const stopWalkRef = useRef<() => void>(() => {});
  const releaseCameraRef = useRef<() => void>(() => {});
  useMouseDrag(boxRef);
  const [windowWidth, setWindowWidth] = useState(358);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [isDoorOpen, setIsDoorOpen] = useState(false);

  const plan = useMemo(() => planForest(count, windowWidth), [count, windowWidth]);
  const { stops, trail, width, height, cabinSide } = plan;
  const sideAtStop = useCallback(
    (stop: number) => (stop === cabinStop ? cabinSide : standingSide(stop)),
    [cabinStop, cabinSide]
  );

  // Where the player should be: the next booth, the cabin once all are cleared, or the last camp.
  const homeStop = isFinishing || (nextIdx < 0 && isAllDone) ? cabinStop : nextIdx >= 0 ? nextIdx + 1 : count;

  /** Where the owl is (in stops), and how far to the side of the trail it stands (-1 to 1). */
  const [initialStop] = useState(() => {
    // It waits at the booth the player just left. A brand-new run sets off from base camp.
    const lastIdx = assignments.findIndex((a) => a.assignmentId === getLastBoothId());
    return lastIdx >= 0 ? lastIdx + 1 : assignments.some((a) => a.attemptCount > 0) ? homeStop : 0;
  });
  const owlAtRef = useRef({ stop: initialStop, side: sideAtStop(initialStop) as number });

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setWindowWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /** Resizes the map straight away, without waiting for React. Scrolling is in zoomed pixels. */
  const setZoom = useCallback(
    (zoom: number) => {
      const box = boxRef.current;
      const sizer = sizerRef.current;
      const scaler = scalerRef.current;
      if (!box || !sizer || !scaler) return;
      // Never so far out that the forest stops short of the window's edges
      const smallest = Math.min(1, Math.max(box.clientWidth / width, box.clientHeight / height));
      const next = Math.min(MAX_ZOOM, Math.max(smallest, zoom));
      zoomRef.current = next;
      sizer.style.width = `${width * next}px`;
      sizer.style.height = `${height * next}px`;
      scaler.style.transform = next === 1 ? "" : `scale(${next})`;
      scaler.style.setProperty("--unzoom", String(1 / next));
      setIsFar(next < FAR_ZOOM);
    },
    [width, height]
  );

  useLayoutEffect(() => setZoom(zoomRef.current), [setZoom]);

  /**
   * Glides until this spot is in the middle of the window at this zoom. Returns how long it takes.
   * The map moves there at once, and the glide plays the difference as a single smooth animation.
   */
  const glideTo = useCallback(
    (spot: Point, zoom: number) => {
      const box = boxRef.current;
      const scaler = scalerRef.current;
      if (!box || !scaler) return 0;
      glideRef.current?.cancel();
      const from = { x: box.scrollLeft, y: box.scrollTop, zoom: zoomRef.current };
      setZoom(zoom);
      const scale = zoomRef.current;
      const to = clampScroll(box, { x: spot.x * scale - box.clientWidth / 2, y: spot.y * scale - box.clientHeight / 2 });
      box.scrollLeft = to.x;
      box.scrollTop = to.y;
      if (Math.hypot(to.x - from.x, to.y - from.y) < 4 && Math.abs(scale - from.zoom) < 0.01) return 0;
      glideRef.current = scaler.animate(
        [
          { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${from.zoom})` },
          { transform: `translate(0px, 0px) scale(${scale})` },
        ],
        { duration: GLIDE_MS, easing: "cubic-bezier(0.45, 0, 0.15, 1)" }
      );
      return GLIDE_MS;
    },
    [setZoom]
  );

  usePinchZoom(boxRef, {
    getZoom: () => zoomRef.current,
    toMap: (at) => {
      const box = boxRef.current;
      const zoom = zoomRef.current;
      return { x: ((box?.scrollLeft ?? 0) + at.x) / zoom, y: ((box?.scrollTop ?? 0) + at.y) / zoom };
    },
    zoomTo: (zoom, anchor, at) => {
      const box = boxRef.current;
      if (!box) return;
      setZoom(zoom);
      box.scrollLeft = anchor.x * zoomRef.current - at.x;
      box.scrollTop = anchor.y * zoomRef.current - at.y;
    },
    onStart: () => {
      glideRef.current?.cancel();
      releaseCameraRef.current();
      // Stretch the picture that is already drawn while the fingers move; it sharpens on release.
      if (scalerRef.current) scalerRef.current.style.willChange = "transform";
    },
    onEnd: () => {
      const box = boxRef.current;
      if (scalerRef.current) scalerRef.current.style.willChange = "";
      const zoom = zoomRef.current;
      if (box && zoom !== 1 && Math.abs(zoom - 1) < SNAP_ZOOM) {
        glideTo(
          { x: (box.scrollLeft + box.clientWidth / 2) / zoom, y: (box.scrollTop + box.clientHeight / 2) / zoom },
          1
        );
      }
    },
  });

  const owlSpot = useCallback(
    (distance: number, side: number): Point => {
      const p = pointOnTrail(trail, distance);
      return { x: p.x + 74 * side, y: p.y + 14 * Math.abs(side) };
    },
    [trail]
  );
  const owlTransform = useCallback(
    (distance: number, side: number) => {
      const { x, y } = owlSpot(distance, side);
      return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    },
    [owlSpot]
  );

  /**
   * Walks the owl to a stop and returns how long it takes. The whole walk (and the camera, when it
   * follows) is handed to the browser as one animation, so it stays smooth while the page is busy.
   */
  const walkOwl = useCallback(
    (toStop: number, options: { delay?: number; follow?: boolean; speed?: number } = {}) => {
      stopWalkRef.current();
      const box = boxRef.current;
      const world = worldRef.current;
      const owl = owlRef.current;
      const bob = bobRef.current;
      if (!box || !world || !owl || !bob) return 0;

      const to = trail.stopDistances[toStop];
      const toSide = sideAtStop(toStop);
      const from = stopToDistance(trail, owlAtRef.current.stop);
      const fromSide = owlAtRef.current.side;
      if (Math.abs(to - from) < 1) return 0;

      const total = Math.abs(to - from);
      const delay = options.delay ?? 0;
      // From beside the camp onto the path, and off it again at the other end
      const merge = Math.min(MERGE_PX, total / 2);
      const sideAfter = (gone: number) => fromSide * easeInOut(Math.max(0, 1 - gone / merge)) + toSide * easeInOut(Math.max(0, 1 - (total - gone) / merge));
      // How far the owl itself has come at each part of the path. It moves sideways too, so that is further than the
      // path is long, and going by the path alone would make it rush at the camps.
      const parts = Math.max(20, Math.ceil(total / 5));
      const walked = [0];
      for (let i = 1; i <= parts; i++) {
        const [a, b] = [i - 1, i].map((n) => owlSpot(from + ((to - from) * n) / parts, sideAfter((total * n) / parts)));
        walked.push(walked[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
      }
      const length = walked[parts];
      const goneAt = (t: number) => {
        const target = length * easeInOut(t);
        const i = Math.max(1, walked.findIndex((w) => w >= target - 0.001));
        return (total * (i - 1 + Math.min(1, (target - walked[i - 1]) / (walked[i] - walked[i - 1] || 1)))) / parts;
      };
      /** The other way round: when it gets there, from 0 to 1 */
      const timeAt = (gone: number) => {
        const n = (gone / total) * parts;
        const i = Math.min(parts - 1, Math.floor(n));
        return Math.acos(1 - (2 * (walked[i] + (walked[i + 1] - walked[i]) * (n - i))) / length) / Math.PI;
      };
      const duration = Math.min(4200, Math.max(520, length / (options.speed ?? 0.24)));
      const distanceAt = (t: number) => from + Math.sign(to - from) * goneAt(t);
      const sideAt = (t: number) => sideAfter(goneAt(t));
      const steps = Math.max(24, Math.ceil(duration / 40));
      const times = Array.from({ length: steps + 1 }, (_, i) => i / steps);

      const walk = owl.animate(
        times.map((t) => ({ transform: owlTransform(distanceAt(t), sideAt(t)) })),
        { delay, duration, fill: "backwards" }
      );
      owl.style.transform = owlTransform(to, toSide);
      const callOffPrints = printsRef.current ? leaveFootprints(printsRef.current, { total, spotAt: (gone) => pointOnTrail(trail, from + Math.sign(to - from) * gone), timeAt, delay, duration }) : null;
      const bobbing = hop(bob, { delay, duration });

      // The camera slides the forest under the window, then hands over to normal scrolling.
      const zoom = zoomRef.current;
      const start = { x: box.scrollLeft, y: box.scrollTop };
      const scrollAt = (t: number): Point => {
        const p = pointOnTrail(trail, distanceAt(t));
        const target = clampScroll(box, { x: p.x * zoom - box.clientWidth / 2, y: p.y * zoom - box.clientHeight * OWL_IN_VIEW });
        const blend = easeInOut(Math.min(1, t * 2));
        return { x: start.x + (target.x - start.x) * blend, y: start.y + (target.y - start.y) * blend };
      };
      let camera = options.follow
        ? world.animate(
            times.map((t) => {
              const at = scrollAt(t);
              return { transform: `translate3d(${((start.x - at.x) / zoom).toFixed(2)}px, ${((start.y - at.y) / zoom).toFixed(2)}px, 0)` };
            }),
            { delay, duration, fill: "both" }
          )
        : null;
      /** Swaps the camera animation for the same position in normal scrolling. */
      const settleCamera = (t: number) => {
        if (!camera) return;
        const at = scrollAt(t);
        const next = { x: box.scrollLeft - start.x + at.x, y: box.scrollTop - start.y + at.y };
        camera.cancel();
        camera = null;
        box.scrollLeft = next.x;
        box.scrollTop = next.y;
      };
      const progress = () => Math.min(1, Math.max(0, (Number(walk.currentTime ?? 0) - delay) / duration));
      /** A touch hands the map back to the player exactly where the camera is. */
      const releaseCamera = () => settleCamera(progress());
      releaseCameraRef.current = releaseCamera;
      const cleanUp = () => {
        releaseCamera();
        box.removeEventListener("pointerdown", releaseCamera);
        box.removeEventListener("wheel", releaseCamera);
      };
      box.addEventListener("pointerdown", releaseCamera);
      box.addEventListener("wheel", releaseCamera, { passive: true });

      let isOver = false;
      walk.onfinish = () => {
        isOver = true;
        owlAtRef.current = { stop: toStop, side: toSide };
        // currentTime is cleared once finished, so settle on the final frame directly.
        settleCamera(1);
        cleanUp();
      };
      stopWalkRef.current = () => {
        if (isOver) return;
        isOver = true;
        const t = progress();
        owlAtRef.current = { stop: distanceToStop(trail, distanceAt(t)), side: sideAt(t) };
        cleanUp();
        walk.cancel();
        bobbing.cancel();
        callOffPrints?.();
        owl.style.transform = owlTransform(distanceAt(t), sideAt(t));
      };
      return duration;
    },
    [trail, owlSpot, owlTransform, sideAtStop]
  );

  // Open the map where the owl is.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const p = pointOnTrail(trail, stopToDistance(trail, owlAtRef.current.stop));
    box.scrollLeft = p.x * zoomRef.current - box.clientWidth / 2;
    box.scrollTop = p.y * zoomRef.current - box.clientHeight * OWL_IN_VIEW;
  }, [trail]);

  const hasWaitedRef = useRef(false);
  // Head for where the player should be: onward after clearing a booth, or back from a detour.
  useLayoutEffect(() => {
    const owl = owlRef.current;
    if (!owl || isFinishing) return;
    if (isWaiting) {
      hasWaitedRef.current = true;
      owl.style.transform = owlTransform(stopToDistance(trail, owlAtRef.current.stop), owlAtRef.current.side);
      return;
    }
    if (prefersReducedMotion()) owlAtRef.current = { stop: homeStop, side: sideAtStop(homeStop) };
    owl.style.transform = owlTransform(stopToDistance(trail, owlAtRef.current.stop), owlAtRef.current.side);
    walkOwl(homeStop, { delay: hasWaitedRef.current ? AFTER_WAIT_MS : ZOOM_OUT_MS + CHEER_MS, follow: true });
    hasWaitedRef.current = false;
    return () => stopWalkRef.current();
  }, [homeStop, sideAtStop, isFinishing, isWaiting, trail, owlTransform, walkOwl]);

  // The end of the run: the owl walks to the cabin and in through the door.
  useEffect(() => {
    if (!isFinishing) return;
    if (prefersReducedMotion()) {
      onArrive();
      return;
    }
    boxRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (zoomRef.current !== 1) glideTo(pointOnTrail(trail, stopToDistance(trail, owlAtRef.current.stop)), 1);
    const doorAt = 450 + walkOwl(cabinStop, { delay: 450, follow: true, speed: 0.3 });
    const openDoor = window.setTimeout(() => setIsDoorOpen(true), doorAt - 250);
    const goInside = window.setTimeout(() => {
      const owl = owlRef.current;
      if (!owl) return;
      const { x, y } = stops[cabinStop];
      owl.animate(
        [
          { transform: owl.style.transform, opacity: 1 },
          { transform: `translate3d(${x}px, ${y + 6}px, 0)`, opacity: 1, offset: 0.55 },
          { transform: `translate3d(${x}px, ${y - 12}px, 0) scale(0.62)`, opacity: 0 },
        ],
        { duration: DOOR_MS, easing: "ease-in-out", fill: "forwards" }
      );
    }, doorAt);
    const leave = window.setTimeout(onArrive, doorAt + DOOR_MS + 250);
    return () => {
      window.clearTimeout(openDoor);
      window.clearTimeout(goInside);
      window.clearTimeout(leave);
    };
  }, [isFinishing, cabinStop, stops, trail, walkOwl, glideTo, onArrive]);

  useEffect(prepareCamps, []);

  const handleVisit = (event: MouseEvent<HTMLAnchorElement>, href: string, courseCode: string) => {
    if (openCamp(event, getBoothTheme(courseCode))) nav(href, "dive", { origin: getMiddle(event.currentTarget) });
  };

  // Celebrate a booth the first time the map is seen after clearing it.
  const solvedKey = assignments.filter((a) => a.isSolved).map((a) => a.assignmentId).join(",");
  useEffect(() => {
    const solved = solvedKey ? solvedKey.split(",") : [];
    const seen = readSolved();
    const fresh = seen ? solved.find((id) => !seen.includes(id)) : undefined;
    try {
      window.sessionStorage.setItem(SOLVED_KEY, JSON.stringify(solved));
    } catch {
      // Without storage the map simply skips the celebration.
    }
    if (fresh) setCelebratingId(fresh);
  }, [solvedKey]);
  useEffect(() => {
    if (!celebratingId) return;
    // Not while a new cup covers the map, which has its own, or while the list shows.
    if (!hasWaitedRef.current && !boxRef.current?.closest(".dq-view-off")) vibrateForCheer();
    const timer = window.setTimeout(() => setCelebratingId(null), ZOOM_OUT_MS + CHEER_MS + 800);
    return () => window.clearTimeout(timer);
  }, [celebratingId]);

  const groundKey = assignments.map((a) => getGroundColor(a.courseCode)).join();
  const walkedKey = `1${assignments.map((a) => (a.isSolved || a.isExcludedByRescue ? 1 : 0)).join("")}${isAllDone ? 1 : 0}`;

  return (
    <div className="absolute inset-0 rounded-[28px]" onClick={isFinishing ? onArrive : undefined}>
      <div ref={boxRef} className="dq-forest-box absolute inset-0 cursor-grab select-none touch-pan-x touch-pan-y overflow-auto overscroll-contain rounded-[28px] active:cursor-grabbing">
        <div ref={sizerRef} className="relative overflow-hidden">
          <div ref={scalerRef} className="absolute left-0 top-0 origin-top-left" style={{ width, height }}>
            <div ref={worldRef} className={`dq-forest relative overflow-hidden ${isFinishing ? "pointer-events-none" : ""}`} style={{ width, height }}>
              <ForestFloor count={count} windowWidth={windowWidth} walkedKey={walkedKey} groundKey={groundKey} />
              <Campfire x={stops[0].x} y={stops[0].y + 20} isLit />

              {/* What the intro lights up: base camp with the owl */}
              <div
                data-intro="camp"
                aria-hidden="true"
                className="pointer-events-none absolute h-[152px] w-[216px] -translate-x-1/2"
                style={{ left: stops[0].x, top: stops[0].y - 108 }}
              />

              <div ref={printsRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" />

              {FIREFLIES.map((f, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="dq-firefly"
                  style={{ left: `${f.x}%`, top: 220 + ((height - 420) * i) / FIREFLIES.length, "--delay": `${f.delay}s` } as CSSProperties}
                />
              ))}

              {assignments.map((assignment, i) => (
                <CampSpot
                  key={assignment.assignmentId}
                  assignment={assignment}
                  index={i}
                  point={stops[i + 1]}
                  isNext={i === nextIdx}
                  isCelebrating={assignment.assignmentId === celebratingId}
                  isFar={isFar}
                  onVisit={handleVisit}
                />
              ))}

              <div className="absolute -translate-x-1/2" style={{ left: stops[cabinStop].x, top: stops[cabinStop].y - 180 }}>
                <Cabin isDoorOpen={isDoorOpen} />
              </div>
              <div
                className="absolute -translate-x-1/2"
                style={{ left: width === windowWidth ? "50%" : stops[cabinStop].x, top: stops[cabinStop].y + 62 }}
              >
                <ReturnSign location={returnRoomLocation} backBy={formatClockTime(returnByAt)} className="w-max max-w-[290px] px-6" />
              </div>

              <div ref={owlRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-20 will-change-transform">
                <span className="absolute -left-5 -top-[3px] h-[9px] w-10 rounded-full bg-black/35" />
                <div ref={bobRef} className="absolute -left-[30px] -top-[54px] origin-bottom will-change-transform">
                  <ClayIcon name="owl" size={60} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="dq-forest-edge pointer-events-none absolute inset-0 z-10 rounded-[28px]" />
    </div>
  );
});
