"use client";

import { memo, useEffect, useRef } from "react";
import { addActor, getActorSize, PIXELS } from "@/components/player/crew/actors";
import type { ActorName } from "@/components/player/crew/crew";
import { pictureOf } from "@/components/player/crew/sprites";
import { BOX, MID } from "@/components/player/crew/stage";

/** An animal at its camp. A picture of it shows until it moves, and for players who asked for less motion. */
export const CrewAnimal = memo(function CrewAnimal({
  name,
  size = getActorSize(name),
  isStill = false,
  isGreeting = false,
}: {
  name: ActorName;
  size?: number;
  isStill?: boolean;
  /** On the question page it starts from rest, right where its entrance ends. */
  isGreeting?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => (ref.current ? addActor(ref.current, name, isGreeting) : undefined), [name, isGreeting, isStill]);

  const scale = size / getActorSize(name);
  // The canvas is bigger than the animal, so there is room to jump.
  const box = { left: size / 2 - MID.x * scale, top: size / 2 - MID.y * scale, width: BOX.width * scale, height: BOX.height * scale };
  return (
    <span aria-hidden="true" className="dq-crew pointer-events-none relative block" style={{ width: size, height: size }}>
      {isStill ? null : <canvas ref={ref} width={BOX.width * PIXELS} height={BOX.height * PIXELS} className="absolute max-w-none" style={box} />}
      {name === "pond" ? null : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pictureOf(name)} alt="" className="absolute max-w-none" style={box} draggable={false} />
      )}
    </span>
  );
});
