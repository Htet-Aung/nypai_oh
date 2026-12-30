"use client";

import { memo, useEffect, useRef, type RefObject } from "react";
import { preload } from "react-dom";
import { ANIMAL_SIZE, ANIMAL_UP, CREW_MAP, CREW_ORDER, FIRE } from "@/components/player/crew/crew";
import { CrewAnimal } from "@/components/player/crew/CrewAnimal";
import { depthOf, MAP_DEPTH } from "@/components/player/crew/depth";
import { startSky, WORLD, type View } from "@/components/player/crew/sky";
import type { Point } from "@/components/player/forest-trail";

/* The painted map: the forest, the camps, the lake and the mountain are one picture. Everything that moves is on top. */

const LAKE = { x: 980, y: 893 };

/** `depth` is for the map, where the owl walks past (see depth.ts). */
export function CrewFire({ x, y, depth }: Point & { depth?: number }) {
  return <span aria-hidden="true" className="dq-crew-fire" style={{ left: x - 35, top: y - 35, zIndex: depth }} />;
}

/** `spots` are all the stops of the map, and `taken` the ones where a booth is. */
export const CrewGround = memo(function CrewGround({ spots, taken }: { spots: Point[]; taken: string }) {
  preload(CREW_MAP, { as: "image" });
  const places = taken.split(",").map(Number);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={CREW_MAP} alt="" width={WORLD.width} height={WORLD.height} className="relative max-w-none" style={{ ...WORLD, zIndex: MAP_DEPTH }} draggable={false} />
      <span className="absolute text-center font-display text-base font-semibold text-[#3a1d08]" style={{ left: 188, top: 154, width: 104 }}>
        Base camp
      </span>
      <CrewFire x={spots[0].x} y={spots[0].y + 34} depth={depthOf(spots[0].y + 34)} />
      {CREW_ORDER.map((name, i) => {
        const { x, y } = spots[i + 1];
        return (
          <span key={name}>
            <CrewFire x={x + FIRE.x} y={y + FIRE.y} depth={depthOf(y + FIRE.y)} />
            {/* A camp without a booth in this quest still has someone living there. */}
            {places.includes(i + 1) ? null : (
              <span className="absolute" style={{ left: x - ANIMAL_SIZE / 2, top: y - ANIMAL_UP - ANIMAL_SIZE / 2 }}>
                <CrewAnimal name={name} />
              </span>
            )}
          </span>
        );
      })}
      <span className="absolute" style={{ left: LAKE.x - ANIMAL_SIZE / 2, top: LAKE.y - ANIMAL_SIZE / 2 }}>
        <CrewAnimal name="pond" />
      </span>
    </div>
  );
});

/** In front of everything on the map except the signs. */
export function CrewSky({ getViewRef }: { getViewRef: RefObject<() => View | null> }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => (ref.current ? startSky(ref.current, () => getViewRef.current()) : undefined), [getViewRef]);
  return <div ref={ref} aria-hidden="true" className="dq-crew-sky" />;
}
