"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Guide, GUIDE_FEET, GUIDE_FILLS, TALK_MS, WAVE_MS } from "@/components/player/crew/guide";

/*
 * The owl during the tour of the map. It is one owl all the way: it flies in, lands on its speech bubble, moves to its
 * place on the card, and flies to where it stands on the map at the end.
 */

const SIZE = 150;
const SWOOP_MS = 1750;
/** Long enough to read each line */
const HELLO_MS = 2100;
const TALKS_MS = 2600;
const TAKE_OFF_MS = 260;
const DIVE_MS = 760;
const HOME_MS = 950;
/** The last part of a flight, when it puts out its feet */
const LANDS_FROM = 0.74;
const SPARKLES = 9;
/** Without its frames by then, the tour goes on without the flight. */
const LOAD_LATEST_MS = 3500;
/** Where it lands, in parts of the height of the screen */
const PERCH = 0.4;

type Point = [x: number, y: number];
interface Spot {
  x: number;
  y: number;
  size: number;
}
export type IntroStage = "hello" | "tour" | "leaving";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Slows down before it lands */
const slowDown = (t: number) => 1 - (1 - t) ** 1.9;

function pointOnCurve([a, b, c, d]: Point[], t: number): Point {
  const s = 1 - t;
  const at = (i: 0 | 1) => s ** 3 * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t ** 3 * d[i];
  return [at(0), at(1)];
}

/** In from the left, up and over to the right, and back to the middle. */
function getSwoop(): Point[] {
  const { innerWidth: w, innerHeight: h } = window;
  return [
    [-SIZE, h * 0.8],
    [w * 0.05, h * -0.02],
    [w * 1.42, h * 0.06],
    [w / 2, h * PERCH],
  ];
}

const getSpot = (element: Element | null): Spot | null => {
  const rect = element?.getBoundingClientRect();
  return rect?.width ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, size: rect.width } : null;
};

export function IntroOwl({
  nickname,
  stage,
  step,
  slotRef,
  onGreeted,
  onHome,
}: {
  nickname: string;
  stage: IntroStage;
  /** Which part of the tour it is at. It talks for a bit whenever that changes. */
  step: number;
  /** Its place on the card */
  slotRef: RefObject<HTMLElement | null>;
  onGreeted: () => void;
  /** It stands on the map again. */
  onHome: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const guideRef = useRef<Guide | null>(null);
  const spotRef = useRef<Spot | null>(null);
  const talksFromRef = useRef(0);
  const [mood, setMood] = useState<"flying" | "hello" | "talking">("flying");
  const [isLoaded, setIsLoaded] = useState(false);
  const [sparkles] = useState(() => {
    const curve = getSwoop();
    return Array.from({ length: SPARKLES }, (_, i) => {
      const t = (i + 1.2) / (SPARKLES + 2.5);
      const [x, y] = pointOnCurve(curve, slowDown(t));
      return { x, y: y + 34 + (i % 3) * 12, delay: t * SWOOP_MS + 60, size: 12 + (i % 3) * 5 };
    });
  });

  // It can't be in two places, so the one on the map is gone meanwhile.
  useEffect(() => {
    document.documentElement.dataset.dqOwlOut = "";
    return () => {
      delete document.documentElement.dataset.dqOwlOut;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const guide = new Guide(canvas);
    let isGone = false;
    const timer = window.setTimeout(() => setIsLoaded(true), LOAD_LATEST_MS);
    guide.load().then(
      () => {
        if (isGone) return;
        guideRef.current = guide;
        guide.want("fly4", "fly3", "fly2");
        window.setTimeout(() => setIsLoaded(true), 120);
      },
      () => setIsLoaded(true)
    );
    return () => {
      isGone = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    talksFromRef.current = performance.now();
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isLoaded) return;
    const guide = guideRef.current;
    let frame = 0;

    const place = (spot: Spot, { lean = 0, squash = 0 } = {}) => {
      spotRef.current = spot;
      const scale = spot.size / GUIDE_FILLS / SIZE;
      // It grows and squashes from its feet, but `spot` is its middle.
      const top = spot.y - SIZE * (GUIDE_FEET - (GUIDE_FEET - 0.5) * scale);
      canvas.style.transform = `translate(${(spot.x - SIZE / 2).toFixed(2)}px, ${top.toFixed(2)}px) rotate(${lean.toFixed(3)}rad) scale(${(scale * (1 + squash * 0.6)).toFixed(4)}, ${(scale * (1 - squash)).toFixed(4)})`;
      canvas.style.visibility = "visible";
    };
    /** Flies along a curve and lands at its end. `k` goes from 0 to 1. */
    const flyAlong = (curve: Point[], k: number, t: number, from: number, to: number, pace: (k: number) => number) => {
      const [x, y] = pointOnCurve(curve, pace(k));
      const [behind] = pointOnCurve(curve, pace(Math.max(0, k - 0.02)));
      const [ahead] = pointOnCurve(curve, pace(Math.min(1, k + 0.02)));
      const speed = (ahead - behind) / (0.04 * window.innerWidth);
      if (k < LANDS_FROM) guide?.fly(speed / 1.1, t);
      else guide?.pose("land", (k - LANDS_FROM) / (1 - LANDS_FROM));
      place({ x, y, size: lerp(from, to, smooth(k)) }, { lean: Math.max(-0.2, Math.min(0.2, speed * 0.12)) * (1 - k) });
    };

    const begun = performance.now();
    const start = spotRef.current;
    const run = (now: number) => {
      const t = Math.max(0, now - begun);

      if (stage === "hello") {
        if (!guide) {
          onGreeted();
          return;
        }
        const perch = { x: window.innerWidth / 2, y: window.innerHeight * PERCH, size: SIZE };
        const landed = t - SWOOP_MS;
        if (landed < 0) {
          const k = t / SWOOP_MS;
          if (k > 0.4) guide.want("land", "fly1");
          // The bubble pops up under its feet.
          if (k > 0.8) setMood("hello");
          flyAlong(getSwoop(), k, t, SIZE * 0.45, SIZE, slowDown);
        } else if (landed < HELLO_MS) {
          guide.want("wave");
          if (landed < 260) guide.pose("land", 1);
          else guide.loop("wave", landed - 260, WAVE_MS);
          place(perch, { squash: 0.1 * Math.sin(clamp(landed / 260) * Math.PI) });
        } else if (landed < HELLO_MS + TALKS_MS) {
          setMood("talking");
          guide.want("up");
          guide.loop("talk", landed - HELLO_MS, TALK_MS);
          place(perch);
        } else {
          const up = (landed - HELLO_MS - TALKS_MS) / TAKE_OFF_MS;
          guide.pose("up", up);
          place({ ...perch, y: perch.y - 26 * clamp((up - 0.45) / 0.55) });
          if (up >= 1) {
            onGreeted();
            return;
          }
        }
      } else if (stage === "tour") {
        const slot = getSpot(slotRef.current);
        const k = start ? t / DIVE_MS : 1;
        if (slot && start && k < 1) {
          const side = slot.x < start.x ? -1 : 1;
          const curve: Point[] = [[start.x, start.y], [start.x - side * 60, start.y - 80], [slot.x - side * 10, slot.y - 120], [slot.x, slot.y]];
          flyAlong(curve, k, t, start.size, slot.size, smooth);
        } else if (slot) {
          // It talks while there is something new to read, and then looks around more slowly.
          const talked = now - Math.max(talksFromRef.current, begun + DIVE_MS);
          guide?.loop("talk", talked, talked < TALK_MS ? TALK_MS : TALK_MS * 1.6);
          place(slot);
        }
      } else {
        const home = getSpot(document.querySelector("[data-map-owl]"));
        const k = t / HOME_MS;
        if (!home || !guide || !start || k >= 1) {
          onHome();
          return;
        }
        const top = Math.min(start.y, home.y) - 110;
        const curve: Point[] = [[start.x, start.y], [lerp(start.x, home.x, 0.2), top], [lerp(start.x, home.x, 0.9), top], [home.x, home.y]];
        flyAlong(curve, k, t, start.size, home.size, smooth);
      }
      frame = window.requestAnimationFrame(run);
    };
    frame = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(frame);
  }, [stage, isLoaded, slotRef, onGreeted, onHome]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {stage === "hello" && isLoaded
        ? sparkles.map(({ x, y, delay, size }) => (
            <svg key={delay} viewBox="-10 -10 20 20" className="dq-owl-sparkle absolute" style={{ left: x - size / 2, top: y, width: size, height: size, animationDelay: `${delay}ms` }}>
              <path d="M0-9C1.5-2.5 2.5-1.5 9 0 2.5 1.5 1.5 2.5 0 9-1.5 2.5-2.5 1.5-9 0-2.5-1.5-1.5-2.5 0-9z" fill="#ffe28a" />
            </svg>
          ))
        : null}
      {stage === "hello" && mood !== "flying" ? (
        <div className="absolute inset-x-0" style={{ top: `calc(${PERCH * 100}% + ${SIZE * 0.36}px)` }}>
          <div key={mood} className="dq-owl-bubble mx-auto w-fit max-w-[min(300px,calc(100%-32px))]">
            <p className="clay relative break-words px-5 py-3.5 text-center text-lg font-bold leading-snug text-ink">
              {mood === "talking" ? "I'm your guide. Let me show you around the forest!" : `Hoo-hoo! Hi ${nickname}!`}
            </p>
          </div>
        </div>
      ) : null}
      <canvas ref={canvasRef} className="invisible absolute left-0 top-0 max-w-none will-change-transform" style={{ width: SIZE, height: SIZE, transformOrigin: `50% ${GUIDE_FEET * 100}%` }} />
    </div>
  );
}
