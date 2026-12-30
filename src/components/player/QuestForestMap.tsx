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
} from "react";
import { getBoothStatus } from "@/components/player/BoothCard";
import { Cabin } from "@/components/player/Cabin";
import { CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCard, getCampLabel, ReturnSign } from "@/components/player/CampCard";
import { CampCharacter, SecurityCamera, useOnScreen } from "@/components/player/CampCharacter";
import { Campfire, ForestFloor } from "@/components/player/ForestScenery";
import {
  distanceNear,
  planForest,
  pointOnTrail,
  stopToDistance,
  waitsBeside,
  type Point,
} from "@/components/player/forest-trail";
import { formatClockTime } from "@/components/ui/format";
import { getMiddle, openCamp, prepareCamps } from "@/components/player/camp-greeting";
import { ANIMAL_SIZE, ANIMAL_UP, getAnimal, getCrewSpots } from "@/components/player/crew/crew";
import { setTrip } from "@/components/player/crew/actors";
import { CrewAnimal } from "@/components/player/crew/CrewAnimal";
import { CrewGround, CrewSky } from "@/components/player/crew/CrewGround";
import { owlDepth } from "@/components/player/crew/depth";
import type { View } from "@/components/player/crew/sky";
import { useMapDrag } from "@/components/player/use-map-drag";
import { usePinchZoom } from "@/components/player/use-pinch-zoom";
import { holdUntilCalm, planFlight } from "@/components/player/owl-flight";
import { getBoothTheme, type ClayIconName } from "@/components/quest/ClayIcons";
import { getLastBoothId, QuestLink, useQuestNav } from "@/components/quest/QuestNav";
import { vibrateForCheer } from "@/components/quest/vibrate";
import { isOpening, onOpening } from "@/components/quest/camp-flight";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

/** Where the owl sits in the window while the camera follows it. */
const OWL_IN_VIEW = 0.45;
const CAMP_WIDTH = 226;
/** From the top of a camp's link down to the middle of the camp */
const CAMP_TOP = 118;
const MAX_ZOOM = 1.6;
/** Further out than this, cards make way for name tags. */
const FAR_ZOOM = 0.72;
/** Letting go this close to normal size settles on it exactly. */
const SNAP_ZOOM = 0.09;
const SOLVED_KEY = "dq_map_solved";
/** The camera needs this long to pull out of a booth before the owl sets off. */
const ZOOM_OUT_MS = 800;
const CHEER_MS = 900;
/** The camera has caught up with the owl by then, also on a long way. */
const CATCH_UP_MS = 1100;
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
  isPainted,
  onVisit,
}: {
  assignment: PublicAssignmentSummaryDTO;
  index: number;
  point: Point;
  isNext: boolean;
  isCelebrating: boolean;
  /** Zoomed far out: a name tag instead of the card. */
  isFar: boolean;
  /** The camp itself is part of the map already, and an animal lives there. */
  isPainted: boolean;
  onVisit: (event: MouseEvent<HTMLAnchorElement>, href: string, courseCode: string) => void;
}) {
  const theme = getBoothTheme(assignment.courseCode);
  const status = getBoothStatus(assignment);
  const isSolved = status === "solved";
  const isLeft = index % 2 === 0;
  const { ref, isOnScreen, isFullyOnScreen } = useOnScreen<HTMLSpanElement>();
  const animal = isPainted ? getAnimal(theme.icon) : undefined;
  // Not moved with a transform, which would put the signs under the clouds.
  const className = "absolute block";
  const style = { left: point.x - CAMP_WIDTH / 2, top: point.y - CAMP_TOP, width: CAMP_WIDTH };
  const label = getCampLabel(assignment, index, isNext);

  const body = (
    <>
      <span ref={ref} data-booth-node={assignment.assignmentId} className="relative block h-[166px]">
        {animal ? null : (
          <>
            <CampGround courseCode={assignment.courseCode} accent={theme.accent} isMirrored={!isLeft} />
            <Campfire x={isLeft ? 196 : 30} y={122} isLit={isSolved || isNext} isActive={isOnScreen} />
            {theme.icon === "shield" ? <SecurityCamera isMirrored={!isLeft} isActive={isOnScreen} /> : null}
          </>
        )}
        {isNext ? <span aria-hidden="true" className="dq-spotlight" /> : null}
        {isCelebrating ? <span aria-hidden="true" className="dq-burst" /> : null}
        <span
          data-camp-character
          className={`absolute ${animal ? "" : "left-1/2 top-0 -ml-[62px]"} ${isCelebrating ? "dq-cheer" : isNext && isOnScreen && !animal ? "dq-float" : ""} ${
            status === "excluded" ? "opacity-60 grayscale" : ""
          }`}
          style={
            animal
              ? { left: (CAMP_WIDTH - ANIMAL_SIZE) / 2, top: CAMP_TOP - ANIMAL_UP - ANIMAL_SIZE / 2 }
              : ({ "--fd": "3.4s" } as CSSProperties)
          }
        >
          {animal ? <CrewAnimal name={animal} /> : <CampCharacter name={theme.icon} isActive={isOnScreen} />}
        </span>
      </span>
      <CampCard assignment={assignment} isCelebrating={isCelebrating} className={`dq-camp-card relative z-[4] mx-1 ${isFullyOnScreen && !isFar ? "" : "dq-camp-card-off"}`} />
      <span aria-hidden="true" className={`dq-camp-tag z-[4] ${isFar ? "" : "dq-camp-tag-off"} ${isSolved ? "bg-mint text-[#032a1b]" : isNext ? "bg-gold text-[#3a2300]" : "bg-[#06141a] text-ink"}`}>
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

/** At the end of the run the owl takes no longer than this to get to the cabin. */
const LAST_FLIGHT_MS = 4200;

/** Keeps a scroll position within what the window can actually show. */
function clampScroll(box: HTMLElement, { x, y }: Point): Point {
  return {
    x: Math.min(box.scrollWidth - box.clientWidth, Math.max(0, x)),
    y: Math.min(box.scrollHeight - box.clientHeight, Math.max(0, y)),
  };
}

/** Over the animals, the clouds, the cards and the signs */
const AIR_DEPTH = 5;
const moveTo = ({ x, y }: Point) => `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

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
  const boxRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const sizerRef = useRef<HTMLDivElement | null>(null);
  const scalerRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(1);
  const glideRef = useRef<Animation | null>(null);
  const [isFar, setIsFar] = useState(false);
  const owlRef = useRef<HTMLDivElement | null>(null);
  const bobRef = useRef<HTMLDivElement | null>(null);
  const stopFlightRef = useRef<() => void>(() => {});
  const releaseCameraRef = useRef<() => void>(() => {});
  useMapDrag(boxRef);
  const [windowWidth, setWindowWidth] = useState(358);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [isDoorOpen, setIsDoorOpen] = useState(false);

  const iconKey = assignments.map((a) => getBoothTheme(a.courseCode).icon).join();
  const plan = useMemo(() => planForest(count, windowWidth, getCrewSpots(iconKey.split(",") as ClayIconName[])), [count, windowWidth, iconKey]);
  const { stops, trail, width, height, cabinSide, places, isPainted } = plan;
  // Stops are counted along the path. On the painted map that isn't the order of the booths.
  const cabinStop = places[count + 1];
  const sideAtStop = useCallback(
    (stop: number) => (stop === cabinStop ? cabinSide : isPainted ? -1 : standingSide(stop)),
    [cabinStop, cabinSide, isPainted]
  );

  // Where the player should be: the next booth, the cabin once all are cleared, or the last camp.
  const homeStop = isFinishing || (nextIdx < 0 && isAllDone) ? cabinStop : places[nextIdx >= 0 ? nextIdx + 1 : count];

  /** The stop where the owl is. */
  const [initialStop] = useState(() => {
    // It waits at the booth the player just left. A brand-new run sets off from base camp.
    const lastIdx = assignments.findIndex((a) => a.assignmentId === getLastBoothId());
    return lastIdx >= 0 ? places[lastIdx + 1] : assignments.some((a) => a.attemptCount > 0) ? homeStop : 0;
  });
  /** `spot` is only for when it was interrupted on its way. */
  const owlAtRef = useRef<{ stop: number; spot?: Point }>({ stop: initialStop });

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

  /** Where the owl stands at a stop */
  const owlSpot = useCallback(
    (stop: number): Point => {
      const distance = stopToDistance(trail, stop);
      const side = sideAtStop(stop);
      const p = pointOnTrail(trail, distance);
      if (!isPainted) return { x: p.x + 74 * side, y: p.y + 14 * Math.abs(side) };
      if (!side) return p;
      const aside = waitsBeside(trail, distance);
      return { x: p.x + aside.x * Math.abs(side), y: p.y + aside.y * Math.abs(side) };
    },
    [trail, isPainted, sideAtStop]
  );

  /** The booths' animals and the owl are stacked by who is closer (see crew/depth.ts). The cabin has no animal. */
  const camps = useMemo(() => stops.slice(0, cabinStop), [stops, cabinStop]);
  /** Puts the owl on the ground somewhere, without flying there. */
  const placeOwl = useCallback(
    (owl: HTMLElement, spot: Point) => {
      owl.style.transform = moveTo(spot);
      owl.style.zIndex = String(isPainted ? owlDepth(spot, camps) : 2);
    },
    [isPainted, camps]
  );

  /**
   * Lets the owl fly to a stop and returns how long it takes. The whole trip (and the camera, when it follows) is
   * handed to the browser as one animation, so it stays smooth while the page is busy.
   */
  const flyOwl = useCallback(
    (toStop: number, options: { delay?: number; follow?: boolean; longest?: number; isPatient?: boolean } = {}) => {
      stopFlightRef.current();
      const box = boxRef.current;
      const world = worldRef.current;
      const owl = owlRef.current;
      const bob = bobRef.current;
      if (!box || !world || !owl || !bob) return 0;

      const from = owlAtRef.current.spot ?? owlSpot(owlAtRef.current.stop);
      const to = owlSpot(toStop);
      if (Math.hypot(to.x - from.x, to.y - from.y) < 1) return 0;

      const delay = options.delay ?? 0;
      const { spot, stop } = owlAtRef.current;
      const flight = planFlight(from, to, {
        pointAt: (distance) => pointOnTrail(trail, distance),
        start: spot ? distanceNear(trail, spot) : stopToDistance(trail, stop),
        end: stopToDistance(trail, toStop),
        longest: options.longest,
      });
      const { duration, spotAt } = flight;
      const times = Array.from({ length: 121 }, (_, i) => i / 120);
      const move = owl.animate(
        times.map((t) => ({ transform: moveTo(spotAt(t)) })),
        { delay, duration, fill: "backwards" }
      );
      // Over the camps, their cards and the clouds while it is in the air. On its own, so the flight itself stays with
      // the graphics chip.
      const lift = owl.animate([{ zIndex: AIR_DEPTH }, { zIndex: AIR_DEPTH }], { delay, duration });
      placeOwl(owl, to);
      const endTrip = setTrip(bob, { move, delay, flight });

      // The camera slides the forest under the window, then hands over to normal scrolling.
      const zoom = zoomRef.current;
      const start = { x: box.scrollLeft, y: box.scrollTop };
      const scrollAt = (t: number): Point => {
        const p = spotAt(t);
        const target = clampScroll(box, { x: p.x * zoom - box.clientWidth / 2, y: p.y * zoom - box.clientHeight * OWL_IN_VIEW });
        const blend = easeInOut(Math.min(1, t / Math.min(0.6, CATCH_UP_MS / duration)));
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
      const stopHolding = options.isPatient ? holdUntilCalm([move, lift, camera]) : () => undefined;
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
      const progress = () => Math.min(1, Math.max(0, (Number(move.currentTime ?? 0) - delay) / duration));
      /** A touch hands the map back to the player exactly where the camera is. */
      const releaseCamera = () => settleCamera(progress());
      releaseCameraRef.current = releaseCamera;
      // It only sets off while the player is on the map. The next time they come back, it starts from the camp they left.
      const stopListening = onOpening(() => {
        if (progress() === 0) stopFlightRef.current();
      });
      const cleanUp = () => {
        stopListening();
        releaseCamera();
        box.removeEventListener("pointerdown", releaseCamera);
        box.removeEventListener("wheel", releaseCamera);
      };
      box.addEventListener("pointerdown", releaseCamera);
      box.addEventListener("wheel", releaseCamera, { passive: true });

      let isOver = false;
      move.onfinish = () => {
        isOver = true;
        endTrip();
        owlAtRef.current = { stop: toStop };
        // currentTime is cleared once finished, so settle on the final frame directly.
        settleCamera(1);
        cleanUp();
      };
      stopFlightRef.current = () => {
        if (isOver) return;
        isOver = true;
        stopHolding();
        const spot = spotAt(progress());
        owlAtRef.current = { stop: owlAtRef.current.stop, spot };
        cleanUp();
        endTrip();
        move.cancel();
        lift.cancel();
        placeOwl(owl, spot);
      };
      return duration;
    },
    [owlSpot, placeOwl, trail]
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
    if (!owl || isFinishing || isOpening()) return;
    if (isWaiting) {
      hasWaitedRef.current = true;
      placeOwl(owl, owlAtRef.current.spot ?? owlSpot(owlAtRef.current.stop));
      return;
    }
    if (prefersReducedMotion()) owlAtRef.current = { stop: homeStop };
    placeOwl(owl, owlAtRef.current.spot ?? owlSpot(owlAtRef.current.stop));
    flyOwl(homeStop, { delay: hasWaitedRef.current ? AFTER_WAIT_MS : ZOOM_OUT_MS + CHEER_MS, follow: true, isPatient: true });
    hasWaitedRef.current = false;
    // While a camp opens the map stays in view, so an owl that is in the air already flies on.
    return () => {
      if (!isOpening()) stopFlightRef.current();
    };
  }, [homeStop, isFinishing, isWaiting, owlSpot, placeOwl, flyOwl]);

  // The end of the run: the owl flies to the cabin and in through the door.
  useEffect(() => {
    if (!isFinishing) return;
    if (prefersReducedMotion()) {
      onArrive();
      return;
    }
    boxRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (zoomRef.current !== 1) glideTo(pointOnTrail(trail, stopToDistance(trail, owlAtRef.current.stop)), 1);
    const doorAt = 450 + flyOwl(cabinStop, { delay: 450, follow: true, longest: LAST_FLIGHT_MS });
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
  }, [isFinishing, cabinStop, stops, trail, flyOwl, glideTo, onArrive]);

  // The next booth is the most likely one to be opened.
  const openKey = [...assignments.slice(Math.max(0, nextIdx)), ...assignments.slice(0, Math.max(0, nextIdx))].map((a) => getBoothTheme(a.courseCode).icon).join();
  useEffect(() => prepareCamps(openKey.split(",") as ClayIconName[]), [openKey]);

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

  /** The part of the map that is in the window, for the clouds */
  const getViewRef = useRef<() => View | null>(() => null);
  useEffect(() => {
    getViewRef.current = () => {
      const box = boxRef.current;
      const world = worldRef.current;
      if (!box || !world) return null;
      // Measured, because the camera moves the map without scrolling it.
      const [frame, map] = [box.getBoundingClientRect(), world.getBoundingClientRect()];
      const zoom = map.width / world.offsetWidth || 1;
      return { x: (frame.left - map.left) / zoom, y: (frame.top - map.top) / zoom, width: frame.width / zoom, height: frame.height / zoom, zoom };
    };
  }, []);

  const groundKey = assignments.map((a) => getGroundColor(a.courseCode)).join();
  const walkedKey = `1${assignments.map((a) => (a.isSolved || a.isExcludedByRescue ? 1 : 0)).join("")}${isAllDone ? 1 : 0}`;

  return (
    <div className="absolute inset-0 rounded-[28px]" onClick={isFinishing ? onArrive : undefined}>
      <div ref={boxRef} className="dq-forest-box absolute inset-0 cursor-grab select-none touch-none overflow-auto overscroll-contain rounded-[28px] active:cursor-grabbing">
        <div ref={sizerRef} className="relative overflow-hidden">
          <div ref={scalerRef} className="absolute left-0 top-0 origin-top-left" style={{ width, height }}>
            <div ref={worldRef} className={`dq-forest relative isolate overflow-hidden ${isFinishing ? "pointer-events-none" : ""}`} style={{ width, height }}>
              {isPainted ? (
                <CrewGround spots={stops} taken={places.join()} />
              ) : (
                <>
                  <ForestFloor count={count} windowWidth={windowWidth} walkedKey={walkedKey} groundKey={groundKey} />
                  <Campfire x={stops[0].x} y={stops[0].y + 20} isLit />
                </>
              )}

              {/* What the intro lights up: base camp with the owl */}
              <div
                data-intro="camp"
                aria-hidden="true"
                className="pointer-events-none absolute h-[152px] w-[216px] -translate-x-1/2"
                style={{ left: stops[0].x, top: stops[0].y - 108 }}
              />

              {(isPainted ? [] : FIREFLIES).map((f, i) => (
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
                  point={stops[places[i + 1]]}
                  isNext={i === nextIdx}
                  isCelebrating={assignment.assignmentId === celebratingId}
                  isFar={isFar}
                  isPainted={isPainted}
                  onVisit={handleVisit}
                />
              ))}

              {isPainted ? null : (
                <div className="absolute -translate-x-1/2" style={{ left: stops[cabinStop].x, top: stops[cabinStop].y - 180 }}>
                  <Cabin isDoorOpen={isDoorOpen} />
                </div>
              )}
              {isPainted ? <CrewSky getViewRef={getViewRef} /> : null}
              <div
                className="absolute z-[4] -translate-x-1/2"
                style={{ left: width === windowWidth ? "50%" : stops[cabinStop].x, top: stops[cabinStop].y + 62 }}
              >
                <ReturnSign location={returnRoomLocation} backBy={formatClockTime(returnByAt)} className="w-max max-w-[290px] px-6" />
              </div>

              <div ref={owlRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[2] will-change-transform">
                <div ref={bobRef} data-map-owl className="absolute -left-10 -top-[70px]">
                  <CrewAnimal name="owl" />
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
