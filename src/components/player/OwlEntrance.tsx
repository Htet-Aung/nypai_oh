"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ClayIcon } from "@/components/quest/ClayIcons";

const SIZE = 148;
const SWOOP_MS = 1350;
/** Long enough to read each line */
const HELLO_MS = 1900;
const TALK_MS = 2500;
const DIVE_MS = 620;
const SPARKLES = 9;

type Point = [x: number, y: number];

function pointOnCurve([a, b, c, d]: Point[], t: number): Point {
  const s = 1 - t;
  const at = (i: 0 | 1) => s ** 3 * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t ** 3 * d[i];
  return [at(0), at(1)];
}

/** In from the left, up and over to the right, and back to the middle. */
function getSwoop(): Point[] {
  const { innerWidth: w, innerHeight: h } = window;
  return [[-SIZE, h * 0.78], [w * 0.1, h * -0.06], [w * 1.35, h * 0.02], [w / 2, h * 0.4]];
}
const slowDown = (t: number) => 1 - (1 - t) ** 2.2;

function Wing({ isRight = false }: { isRight?: boolean }) {
  return (
    <g transform={isRight ? "translate(64 0) scale(-1 1)" : undefined}>
      <g className={`dq-wing ${isRight ? "dq-wing-right" : ""}`}>
        <path d="M16 26C5 22-9 22-20 10c-2 8 0 14 3 18-2 1-3 1-5 0 1 7 6 11 11 13-2 1-3 2-5 1 6 7 20 10 32 4z" fill="url(#dq-wing-far)" />
        <path d="M17 26C8 25-2 24-10 18c0 7 4 12 8 14-1 1-2 1-3 1 5 6 14 8 22 6z" fill="url(#dq-wing-near)" />
      </g>
    </g>
  );
}

/** The guide flies in, introduces itself, and lands in its place on the card. */
export function OwlEntrance({ nickname, slotRef, onDive, onLanded }: { nickname: string; slotRef: RefObject<HTMLElement | null>; onDive: () => void; onLanded: () => void }) {
  const owlRef = useRef<HTMLDivElement | null>(null);
  const [mood, setMood] = useState<"flying" | "hello" | "talking">("flying");
  const [sparkles] = useState(() => {
    const curve = getSwoop();
    return Array.from({ length: SPARKLES }, (_, i) => {
      const t = (i + 1.2) / (SPARKLES + 2.5);
      const [x, y] = pointOnCurve(curve, slowDown(t));
      return { x, y: y + 34 + (i % 3) * 12, delay: t * SWOOP_MS + 60, size: 12 + (i % 3) * 5 };
    });
  });

  useEffect(() => {
    const owl = owlRef.current;
    if (!owl) return;
    let isGone = false;
    let current: Animation | null = null;
    const move = (x: number, y: number, turn = 0, scale = 1) =>
      `translate(${(x - SIZE / 2).toFixed(1)}px, ${(y - SIZE / 2).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    const play = (frames: string[], duration: number, easing = "linear") => {
      owl.style.transform = frames[frames.length - 1];
      current = owl.animate(frames.map((transform) => ({ transform })), { duration, easing });
      return current.finished;
    };

    const fly = async () => {
      const curve = getSwoop();
      const [, , , [x, y]] = curve;
      const swoop = Array.from({ length: 49 }, (_, i) => {
        const t = slowDown(i / 48);
        const [px, py] = pointOnCurve(curve, t);
        const [nx] = pointOnCurve(curve, Math.min(1, t + 0.02));
        // Leans into the turn, and comes closer as it arrives
        return move(px, py, Math.max(-24, Math.min(24, (nx - px) * 1.6)) * (1 - t ** 6), 0.5 + 0.5 * t);
      });
      await play(swoop, SWOOP_MS);
      if (isGone) return;
      setMood("hello");
      const hover = (times: number) => Array.from({ length: times * 16 + 1 }, (_, i) => move(x, y - 4 + 4 * Math.cos((i * Math.PI) / 8), 3 * Math.sin((i * Math.PI) / 16)));
      await play(hover(2), HELLO_MS);
      if (isGone) return;
      setMood("talking");
      await play(hover(2), TALK_MS);
      if (isGone) return;
      setMood("flying");
      const slot = slotRef.current?.getBoundingClientRect();
      onDive();
      if (slot) {
        const [toX, toY] = [slot.x + slot.width / 2, slot.y + slot.height / 2];
        const side = toX < x ? -1 : 1;
        const dive = Array.from({ length: 25 }, (_, i) => {
          const t = (i / 24) ** 1.5;
          const [px, py] = pointOnCurve([[x, y], [x - side * 50, y - 70], [toX - side * 10, toY - 130], [toX, toY]], t);
          return move(px, py, side * 16 * Math.sin(Math.PI * t), 1 + (slot.width / SIZE - 1) * t);
        });
        await play(dive, DIVE_MS);
      }
      if (!isGone) onLanded();
    };
    // Cancelled when the player skips ahead.
    fly().catch(() => undefined);
    return () => {
      isGone = true;
      current?.cancel();
    };
  }, [slotRef, onDive, onLanded]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {sparkles.map(({ x, y, delay, size }) => (
        <svg key={delay} viewBox="-10 -10 20 20" className="dq-owl-sparkle absolute" style={{ left: x - size / 2, top: y, width: size, height: size, animationDelay: `${delay}ms` }}>
          <path d="M0-9C1.5-2.5 2.5-1.5 9 0 2.5 1.5 1.5 2.5 0 9-1.5 2.5-2.5 1.5-9 0-2.5-1.5-1.5-2.5 0-9z" fill="#ffe28a" />
        </svg>
      ))}
      <div
        ref={owlRef}
        className={`dq-owl-flyer absolute left-0 top-0 ${mood === "hello" ? "dq-owl-hello" : mood === "talking" ? "dq-owl-talking" : ""}`}
        style={{ width: SIZE, height: SIZE, transform: `translate(${-SIZE * 2}px, 0)` }}
      >
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="dq-wing-near" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" stopColor="#a9b9ff" />
              <stop offset="1" stopColor="#4a63ee" />
            </linearGradient>
            <linearGradient id="dq-wing-far" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" stopColor="#6d84ff" />
              <stop offset="1" stopColor="#2536a8" />
            </linearGradient>
          </defs>
          <Wing />
          <Wing isRight />
        </svg>
        <ClayIcon name="owl" size={SIZE} className="absolute inset-0" />
        <svg viewBox="0 0 64 64" className="dq-owl-lids absolute inset-0 h-full w-full">
          <circle cx="23.5" cy="29" r="8.4" fill="#6f87ff" />
          <circle cx="40.5" cy="29" r="8.4" fill="#5f79fb" />
          <path d="M18 31q5.5 3.5 11 0M35 31q5.5 3.5 11 0" stroke="#2536a8" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </svg>
      </div>
      {mood === "flying" ? null : (
        <div key={mood} className="dq-owl-bubble absolute inset-x-0 top-[calc(40%+96px)] mx-auto w-fit max-w-[min(300px,calc(100%-32px))]">
          <p className="clay relative break-words px-5 py-3.5 text-center text-lg font-bold leading-snug text-ink">
            {mood === "hello" ? `Hoo-hoo! Hi ${nickname}!` : "I'm your guide. Let me show you around the forest!"}
          </p>
        </div>
      )}
    </div>
  );
}
