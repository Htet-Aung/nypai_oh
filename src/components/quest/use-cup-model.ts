"use client";

import { useEffect, useState, type RefObject } from "react";
import { createCupModel, drawCupFace, loadCupPicture } from "@/components/quest/cup-model";
import type { CupTone } from "@/components/quest/ScoreCup";
import type { Solid } from "@/components/quest/solid";

/**
 * Builds the 3D cup from the flat ScoreCup inside `flatRef` and puts it in `holderRef`. Null until it
 * is ready, and where 3D isn't available, so the flat cup shows instead.
 */
export function useCupModel({
  flatRef,
  holderRef,
  tone,
  score,
  size,
  isWhole = false,
  zoom = 1,
}: {
  flatRef: RefObject<HTMLElement | null>;
  holderRef: RefObject<HTMLElement | null>;
  tone: CupTone;
  score: number;
  /** Of the flat cup, in pixels */
  size: number;
  /** Round at the back as well, for a cup that spins. */
  isWhole?: boolean;
  /** How much it gets enlarged at most. It is drawn sharp enough for that. */
  zoom?: number;
}): Solid | null {
  const [built, setBuilt] = useState<{ model: Solid; picture: HTMLImageElement; tone: CupTone } | null>(null);

  useEffect(() => {
    const svg = flatRef.current?.querySelector("svg");
    const holder = holderRef.current;
    if (!svg || !holder) return;
    let isGone = false;
    let model: Solid | null = null;
    const pixelsPerUnit = ((size * zoom) / 64) * Math.max(zoom > 1 ? 2 : 1, Math.min(3, window.devicePixelRatio || 1));
    const build = async () => {
      const [picture] = await Promise.all([loadCupPicture(svg, pixelsPerUnit > 8 ? 1024 : 512), document.fonts.ready]);
      const text = svg.querySelector("text");
      if (isGone || !text) return;
      model = createCupModel(tone, pixelsPerUnit, isWhole);
      if (!model) return;
      model.canvas.className = "block h-full w-full";
      model.canvas.addEventListener("webglcontextlost", () => {
        if (!isGone) setBuilt(null);
      });
      // Painted before anyone can see or pose it. An unpainted model is a black box.
      model.paint(drawCupFace(picture, text));
      model.redraw();
      holder.replaceChildren(model.canvas);
      setBuilt({ model, picture, tone });
    };
    // The flat cup stays if anything goes wrong.
    build().catch(() => undefined);
    return () => {
      isGone = true;
      model?.dispose();
      setBuilt(null);
    };
  }, [flatRef, holderRef, tone, size, isWhole, zoom]);

  // After every change of the score, which is read from the flat cup
  useEffect(() => {
    const text = flatRef.current?.querySelector("text");
    if (!built || !text) return;
    built.model.paint(drawCupFace(built.picture, text));
    built.model.redraw();
  }, [flatRef, built, score]);

  return built?.tone === tone ? built.model : null;
}
