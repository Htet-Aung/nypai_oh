"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { FlipAngleContext } from "@/components/player/flip-angle";
import { getRank } from "@/components/player/PrizeProgress";
import { createCupModel, drawCupFace, loadCupPicture, MODEL_UNITS } from "@/components/quest/cup-model";
import { useCountUp } from "@/components/quest/QuestUi";
import { ScoreCup } from "@/components/quest/ScoreCup";
import type { Solid } from "@/components/quest/solid";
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
  const modelRef = useRef<{ model: Solid; picture: HTMLImageElement } | null>(null);
  const [solidTone, setSolidTone] = useState<string | null>(null);
  const isSolid = solidTone === tone;

  useEffect(() => {
    const svg = flatRef.current?.querySelector("svg");
    const holder = holderRef.current;
    if (!svg || !holder || !angle) return;
    let isGone = false;
    let model: Solid | null = null;
    let stop = () => {};
    const build = async () => {
      const [picture] = await Promise.all([loadCupPicture(svg), document.fonts.ready]);
      if (isGone) return;
      model = createCupModel(tone, (SIZE / 64) * Math.min(3, window.devicePixelRatio || 1));
      const score = svg.querySelector("text");
      if (!model || !score) return;
      model.canvas.className = "block h-full w-full";
      model.canvas.addEventListener("webglcontextlost", () => {
        if (!isGone) setSolidTone(null);
      });
      model.paint(drawCupFace(picture, score));
      const { draw } = model;
      stop = angle.subscribe(draw);
      holder.replaceChildren(model.canvas);
      modelRef.current = { model, picture };
      setSolidTone(tone);
    };
    // The flat cup stays if anything goes wrong.
    build().catch(() => undefined);
    return () => {
      isGone = true;
      stop();
      model?.dispose();
      modelRef.current = null;
    };
  }, [angle, tone]);

  useEffect(() => {
    const score = flatRef.current?.querySelector("text");
    if (!modelRef.current || !score || !angle) return;
    const { model, picture } = modelRef.current;
    model.paint(drawCupFace(picture, score));
    model.draw(angle.value);
  }, [angle, shownPoints, isSolid]);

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
        style={{ width: MODEL_SIZE, height: MODEL_SIZE, left: (SIZE - MODEL_SIZE) / 2, top: (SIZE - MODEL_SIZE) / 2, visibility: isSolid ? "visible" : "hidden" }}
      />
      <span ref={flatRef} className={`absolute inset-0 ${isSolid ? "dq-cup-painted" : ""}`}>
        <ScoreCup tone={tone} score={shownPoints} size={SIZE} />
      </span>
    </span>
  );
}
