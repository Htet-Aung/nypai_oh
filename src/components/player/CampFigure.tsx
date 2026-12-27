"use client";

import { useEffect, useRef, useState } from "react";
import { addFigure } from "@/components/player/camp-poses";
import { CampCharacter } from "@/components/player/CampCharacter";
import type { ClayIconName } from "@/components/quest/ClayIcons";

const LOOP_MS = 9000;

/** A camp's character in 3D, standing on the question page. Its picture shows until it is ready, and where 3D isn't available. */
export function CampFigure({ name }: { name: ClayIconName }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [isLanding, setIsLanding] = useState(true);

  // Building it takes a moment, which would show in the entrance of the camp.
  useEffect(() => {
    const isOver = () => document.querySelector(".dq-entrance") === null;
    const timer = window.setInterval(() => {
      if (!isOver()) return;
      window.clearInterval(timer);
      setIsLanding(false);
    }, isOver() ? 0 : 120);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const character = ref.current;
    if (isLanding) return;
    const figure = character && addFigure(character, name);
    if (!figure) return;
    figure.pose(0);
    figure.setShown(true);
    figure.canvas.addEventListener("webglcontextlost", () => figure.setShown(false));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return figure.dispose;

    let frame = 0;
    let isOnScreen = true;
    let elapsed = 0;
    let last: number | null = null;
    const step = (now: number) => {
      // Stands still until the icon from the map has landed on it (see camp-flight.ts).
      const isWaiting = document.documentElement.dataset.dqFlight !== undefined;
      if (last !== null && !isWaiting) {
        elapsed += Math.min(100, now - last);
        figure.pose((elapsed % LOOP_MS) / LOOP_MS);
      }
      last = now;
      frame = isOnScreen ? window.requestAnimationFrame(step) : 0;
    };
    frame = window.requestAnimationFrame(step);
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry.isIntersecting;
      if (isOnScreen && !frame) {
        last = null;
        frame = window.requestAnimationFrame(step);
      }
    });
    observer.observe(character);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      figure.dispose();
    };
  }, [name, isLanding]);

  return (
    <span ref={ref} className="block">
      <CampCharacter name={name} isActive />
    </span>
  );
}
