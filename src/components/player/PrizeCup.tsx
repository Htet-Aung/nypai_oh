"use client";

import { useContext, useEffect, useRef } from "react";
import { FlipAngleContext } from "@/components/player/flip-angle";
import { getRank } from "@/components/player/PrizeProgress";
import { MODEL_UNITS } from "@/components/quest/cup-model";
import { useCountUp } from "@/components/quest/QuestUi";
import { ScoreCup } from "@/components/quest/ScoreCup";
import { useCupModel } from "@/components/quest/use-cup-model";
import type { RewardTierDTO } from "@/types/api";

const SIZE = 96;
const MODEL_SIZE = (SIZE * MODEL_UNITS) / 64;

/**
 * The cup won so far with the score on it. It is a real 3D cup that turns along with the card. The
 * flat drawing underneath is what the model is painted with, and stays where 3D isn't available.
 */
export function PrizeCup({ points, current }: { points: number; current: RewardTierDTO | null }) {
  const angle = useContext(FlipAngleContext);
  const shownPoints = useCountUp(points);
  const rank = current ? getRank(current) : null;
  const tone = rank?.tone ?? "empty";

  const flatRef = useRef<HTMLSpanElement | null>(null);
  const holderRef = useRef<HTMLSpanElement | null>(null);
  const glowRef = useRef<HTMLSpanElement | null>(null);
  const model = useCupModel({ flatRef, holderRef, tone, score: shownPoints, size: SIZE });
  const isSolid = model !== null;

  useEffect(() => {
    if (model) return angle?.subscribe((degrees) => model.draw(degrees));
  }, [angle, model]);

  // The glow and the sparkles belong to the front of the card. The cup is taller than the card, so it
  // fades behind the messages instead of sticking out.
  useEffect(
    () =>
      angle?.subscribe((degrees) => {
        const turned = Math.cos((degrees * Math.PI) / 180);
        const facing = Math.max(0, turned);
        if (holderRef.current) holderRef.current.style.opacity = String(Math.min(1, Math.max(0, 2.4 + turned * 3)));
        if (glowRef.current) glowRef.current.style.opacity = String(facing);
        flatRef.current?.style.setProperty("--facing", facing > 0.98 ? "1" : "0");
      }),
    [angle]
  );

  return (
    <span data-score-cup aria-hidden="true" className="absolute left-0 top-0 block" style={{ width: SIZE, height: SIZE }}>
      <span
        ref={glowRef}
        className="absolute -left-8 top-1/2 h-40 w-40 -translate-y-1/2"
        style={{ background: `radial-gradient(circle, ${rank?.glow ?? "rgba(120,150,255,0.35)"} 0%, transparent 66%)` }}
      />
      <span
        ref={holderRef}
        className="absolute"
        style={{ width: MODEL_SIZE, height: MODEL_SIZE, left: (SIZE - MODEL_SIZE) / 2, top: (SIZE - MODEL_SIZE) / 2, visibility: isSolid ? undefined : "hidden" }}
      />
      <span ref={flatRef} className={`absolute inset-0 ${isSolid ? "dq-cup-painted" : ""}`}>
        <ScoreCup tone={tone} score={shownPoints} size={SIZE} />
      </span>
    </span>
  );
}
