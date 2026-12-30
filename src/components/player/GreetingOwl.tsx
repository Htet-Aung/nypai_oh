"use client";

import { useEffect, useRef, useState } from "react";
import { Guide, GUIDE_FILLS, TALK_MS, WAVE_MS } from "@/components/player/crew/guide";

/** It waves twice, looks around for a while, and waves again. */
const WAVES_MS = WAVE_MS * 2;
const ROUND_MS = WAVES_MS + 6400;

/** The guide on the screen before the start. It is as big as the space it gets, and waves at the player. */
export function GreetingOwl() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const guide = new Guide(canvas);
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let isGone = false;
    guide.load().then(
      () => {
        if (isGone) return;
        guide.want("land", "wave");
        const start = performance.now() + 350;
        const run = (now: number) => {
          const t = Math.max(0, now - start) % ROUND_MS;
          if (isStill || now < start) guide.pose("land", 1);
          else if (t < WAVES_MS) guide.loop("wave", t, WAVE_MS);
          // Slower than when it really talks
          else guide.loop("talk", t - WAVES_MS, TALK_MS * 1.28);
          if (now >= start - 150) setIsShown(true);
          if (!isStill || now < start) frame = window.requestAnimationFrame(run);
        };
        frame = window.requestAnimationFrame(run);
      },
      () => undefined
    );
    return () => {
      isGone = true;
      window.cancelAnimationFrame(frame);
    };
  }, []);
  // The frames have some room around the owl for its wings.
  const wide = `${100 / GUIDE_FILLS}%`;
  const off = `${(100 - 100 / GUIDE_FILLS) / 2}%`;
  return (
    <span aria-hidden="true" className="pointer-events-none relative block aspect-square h-full">
      <span className="absolute left-1/2 top-[84%] h-[8%] w-1/2 -translate-x-1/2 rounded-[50%] bg-black/40 blur-[5px]" />
      <canvas ref={ref} className={`absolute max-w-none transition-opacity duration-200 ${isShown ? "" : "opacity-0"}`} style={{ width: wide, height: wide, left: off, top: off }} />
    </span>
  );
}
