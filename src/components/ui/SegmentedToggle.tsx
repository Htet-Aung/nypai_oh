"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { LucideIcon } from "lucide-react";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon: LucideIcon;
}

/** Each end of the pill is on its own spring: the front one is quick and drags the back one along. */
const FRONT = { pull: 420, drag: 30 };
const BACK = { pull: 150, drag: 17 };
/** How much of the pill's own width it has to be pulled before it lets go to the other side. */
const LETS_GO_AT = 0.35;
const DRAG_STARTS_PX = 5;

/** Where the ends of the pill are, from 0 to 2 with one per option, and how fast they move. */
interface Pill {
  left: number;
  right: number;
  leftSpeed: number;
  rightSpeed: number;
}

const STEP_MS = 1000 / 60;

const restAt = (index: number): Pill => ({ left: index, right: index + 1, leftSpeed: 0, rightSpeed: 0 });

/** The whole way to an option, one entry per step. */
function planMove(from: Pill, index: number): Pill[] {
  const target = restAt(index);
  const isRightward = target.left + target.right > from.left + from.right;
  const path = [from];
  let now = from;
  const spring = (at: number, speed: number, to: number, { pull, drag }: typeof FRONT) => {
    for (let i = 0; i < 4; i++) {
      speed += ((to - at) * pull - speed * drag) * (STEP_MS / 4000);
      at += speed * (STEP_MS / 4000);
    }
    return [at, speed];
  };
  for (let i = 0; i < 90; i++) {
    const [left, leftSpeed] = spring(now.left, now.leftSpeed, target.left, isRightward ? BACK : FRONT);
    const [right, rightSpeed] = spring(now.right, now.rightSpeed, target.right, isRightward ? FRONT : BACK);
    now = { left, right, leftSpeed, rightSpeed };
    path.push(now);
    const isThere = Math.abs(left - target.left) + Math.abs(right - target.right) < 0.004;
    if (isThere && Math.abs(leftSpeed) + Math.abs(rightSpeed) < 0.05) break;
  }
  return [...path, target];
}

/**
 * The pill is two full-width rounded windows on top of each other: one marks its left end, the other
 * its right end, and the gold copy behind them stays put. Moving them needs nothing but transforms, so
 * the graphics chip can run it while the page is busy switching views. A stretched pill gets thinner.
 */
function getTransforms({ left, right }: Pill): string[] {
  const from = Math.max(0, Math.min(1.7, left)) * 50;
  const to = Math.min(2, Math.max(0.3, right)) * 50;
  const height = 1 - Math.max(0, Math.min(0.2, ((to - from) / 50 - 1) * 0.28));
  return [
    `translateX(${from}%) scaleY(${height})`,
    `translateX(${to - from - 100}%)`,
    `translateX(${100 - to}%) scaleY(${1 / height})`,
  ];
}

/** Two-way switch with a stretchy pill. A tap anywhere on it swaps, and the pill can be pulled across. */
export function SegmentedToggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [SegmentOption<T>, SegmentOption<T>];
  value: T;
  onChange: (value: T) => void;
}) {
  const index = value === options[1].value ? 1 : 0;
  const [firstTransforms] = useState(() => getTransforms(restAt(index)));
  const leftRef = useRef<HTMLSpanElement | null>(null);
  const rightRef = useRef<HTMLSpanElement | null>(null);
  const copyRef = useRef<HTMLSpanElement | null>(null);
  const moveRef = useRef<{ path: Pill[]; animations: Animation[] }>({ path: [restAt(index)], animations: [] });
  const goalRef = useRef<number | null>(index);
  const pullRef = useRef<{ x: number; optionWidth: number; isPulling: boolean; at: number } | null>(null);
  const wasPulledRef = useRef(false);
  const switchFrameRef = useRef(0);

  const getPill = useCallback((): Pill => {
    const { path, animations } = moveRef.current;
    const time = Number(animations[0]?.currentTime ?? 0);
    return path[animations.length > 0 ? Math.min(path.length - 1, Math.round(time / STEP_MS)) : path.length - 1];
  }, []);

  const place = useCallback((pill: Pill) => {
    const transforms = getTransforms(pill);
    [leftRef, rightRef, copyRef].forEach((ref, i) => {
      if (ref.current) ref.current.style.transform = transforms[i];
    });
    moveRef.current.animations.forEach((animation) => animation.cancel());
    moveRef.current = { path: [pill], animations: [] };
  }, []);

  const moveTo = useCallback(
    (goal: number) => {
      if (goalRef.current === goal) return;
      goalRef.current = goal;
      const from = getPill();
      place(restAt(goal));
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const path = planMove(from, goal);
      const transforms = path.map(getTransforms);
      const animations = [leftRef, rightRef, copyRef].flatMap((ref, i) =>
        ref.current ? [ref.current.animate(transforms.map((t) => ({ transform: t[i] })), { duration: (path.length - 1) * STEP_MS })] : []
      );
      moveRef.current = { path, animations };
      animations[0]?.finished.then(
        () => {
          if (moveRef.current.path === path) moveRef.current = { path: [restAt(goal)], animations: [] };
        },
        () => undefined
      );
    },
    [getPill, place]
  );

  useEffect(() => moveTo(index), [index, moveTo]);

  /** The pill sets off first. Switching what's below it can take a moment. */
  const choose = (next: number) => {
    moveTo(next);
    window.cancelAnimationFrame(switchFrameRef.current);
    if (next === index) return;
    switchFrameRef.current = window.requestAnimationFrame(() => {
      switchFrameRef.current = window.requestAnimationFrame(() => onChange(options[next].value));
    });
  };

  const startPull = (event: PointerEvent<HTMLDivElement>) => {
    wasPulledRef.current = false;
    if (!event.isPrimary) return;
    pullRef.current = { x: event.clientX, optionWidth: event.currentTarget.clientWidth / 2, isPulling: false, at: 0 };
  };
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const from = pullRef.current;
    if (!from) return;
    if (!from.isPulling) {
      if (Math.abs(event.clientX - from.x) < DRAG_STARTS_PX) return;
      // Starts counting here, so the pill doesn't jump.
      from.x = event.clientX;
      from.isPulling = true;
      wasPulledRef.current = true;
      goalRef.current = null;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const reach = Math.max(-1, Math.min(1, (event.clientX - from.x) / from.optionWidth));
    const before = getPill();
    const seconds = Math.max(0.004, (event.timeStamp - from.at) / 1000);
    const isFirst = from.at === 0;
    from.at = event.timeStamp;
    // The end being pulled follows the finger. The other holds on, and gives way only a little.
    const left = index === 0 ? Math.max(0, reach) * 0.22 : 1 + (reach < 0 ? reach : reach * 0.12);
    const right = index === 0 ? 1 + (reach > 0 ? reach : reach * 0.12) : 2 + Math.min(0, reach) * 0.22;
    const getSpeed = (now: number, then: number) => (isFirst ? 0 : Math.max(-8, Math.min(8, (now - then) / seconds)));
    place({ left, right, leftSpeed: getSpeed(left, before.left), rightSpeed: getSpeed(right, before.right) });
  };
  const endPull = (event: PointerEvent<HTMLDivElement>) => {
    const from = pullRef.current;
    pullRef.current = null;
    if (!from?.isPulling) return;
    const reach = (event.clientX - from.x) / from.optionWidth;
    const hasLetGo = event.type === "pointerup" && (index === 0 ? reach : -reach) > LETS_GO_AT;
    choose(hasLetGo ? 1 - index : index);
  };

  const renderOption = ({ label: text, icon: Icon }: SegmentOption<T>) => (
    <>
      <Icon className="h-3.5 w-3.5 max-[389px]:hidden" aria-hidden="true" />
      {text}
    </>
  );
  const optionClass = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold";

  const windowClass = "pointer-events-none absolute inset-0 overflow-hidden rounded-full will-change-transform";

  return (
    <div
      role="group"
      aria-label={label}
      className="clay-inset relative shrink-0 cursor-grab touch-pan-y select-none rounded-full p-1 active:cursor-grabbing"
      onClick={() => {
        // Letting go after a pull isn't a tap.
        if (!wasPulledRef.current) choose(1 - (goalRef.current ?? index));
      }}
      onPointerDown={startPull}
      onPointerMove={pull}
      onPointerUp={endPull}
      onPointerCancel={endPull}
    >
      <div className="relative grid grid-cols-2">
        {options.map((option, i) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={(event) => {
              // The keyboard picks the option it is on. Taps are handled by the whole switch.
              if (event.detail !== 0) return;
              event.stopPropagation();
              choose(i);
            }}
            className={`${optionClass} text-ink-soft`}
          >
            {renderOption(option)}
          </button>
        ))}
        {/* The words change colour exactly where the pill covers them. */}
        <span ref={leftRef} aria-hidden="true" className={windowClass} style={{ transform: firstTransforms[0] }}>
          <span ref={rightRef} className={windowClass} style={{ transform: firstTransforms[1] }}>
            <span
              ref={copyRef}
              className="absolute inset-0 grid grid-cols-2 bg-[linear-gradient(180deg,#ffe07a,#ffc42e)] text-[#3a2300] will-change-transform"
              style={{ transform: firstTransforms[2] }}
            >
              {options.map((option) => (
                <span key={option.value} className={optionClass}>
                  {renderOption(option)}
                </span>
              ))}
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}
