"use client";

import { useEffect, useRef } from "react";
import { CREW_MAP } from "@/components/player/crew/crew";
import { watchSky, WORLD } from "@/components/player/crew/sky";

/*
 * Matte glass around the map. It bends what is at the edge of the map: you see it mirrored and squeezed together there,
 * and blurry. There is no line between the two: the blur slowly clears up towards the middle of the map.
 */

/** How far the glass goes past the map (see .dq-glass in quest-theme.css), and how much of the map is squeezed into that */
const WIDE = 6;
const BENDS = 10;
/** How far into the map it has cleared up */
const CLEARS = 14;
/** Everything of the glass is in a band this wide. */
const BAND = 40;
/** Pixels of the glass to a pixel of the screen. It is blurry, so it doesn't need many. */
const SHARP = 0.42;
/** Phones with a fast screen ask for twice as many frames. */
const LOOKS_MS = 10;
/** The map is kept this small for it. */
const SMALL = 0.36;
/** How far apart the copies are that blur the glass, in pixels of the screen. So it is as blurry at every zoom. */
const BLURS = [2.4, 4.6];
/** The list isn't on the painted map, so it borrows a piece of forest from there. */
const LIST_FOREST = { x: 800, y: 560, speed: 0.12 };
/** What makes it matte. The forest of the list is darker. */
const TINT = { map: "rgba(226, 238, 248, 0.06)", list: "rgba(10, 58, 52, 0.62)" };

interface View {
  x: number;
  y: number;
  width: number;
  height: number;
  tint: string;
  /** The map itself, unless the list is open */
  forest: HTMLElement | null;
}

/** The part of the painted map behind the window that is open */
function getView(frame: HTMLElement): View | null {
  const box = frame.parentElement?.querySelector<HTMLElement>(".dq-view:not(.dq-view-off) .dq-forest-box");
  const forest = box?.querySelector<HTMLElement>(".dq-forest");
  if (!box || !forest) return null;
  // Measured, because the camera moves the map without scrolling it.
  const [seen, all] = [box.getBoundingClientRect(), forest.getBoundingClientRect()];
  const isMap = forest.offsetWidth > box.offsetWidth * 1.5;
  const zoom = all.width / forest.offsetWidth || 1;
  const view = { x: (seen.left - all.left) / zoom, y: (seen.top - all.top) / zoom, width: seen.width / zoom, height: seen.height / zoom, tint: isMap ? TINT.map : TINT.list, forest: isMap ? forest : null };
  return isMap ? view : { ...view, x: LIST_FOREST.x, y: LIST_FOREST.y + view.y * LIST_FOREST.speed };
}

/** Keeps the drawing to a band along the edge. The middle is clear anyway, and leaving it out saves the phone a lot of work. */
function clipToEdge(g: CanvasRenderingContext2D, [x, y, wide, high]: readonly [number, number, number, number], bandX: number, bandY: number) {
  g.beginPath();
  g.rect(x, y, wide, bandY);
  g.rect(x, y + high - bandY, wide, bandY);
  g.rect(x, y + bandY, bandX, high - 2 * bandY);
  g.rect(x + wide - bandX, y + bandY, bandX, high - 2 * bandY);
  g.clip();
}

/** The size of the glass on the page, and of its picture. The picture has whole pixels, so its scale is a bit different on every phone. */
interface Size {
  width: number;
  height: number;
  wide: number;
  high: number;
}

/** `spare` is a second picture of the same size. */
function paint(g: CanvasRenderingContext2D, spare: CanvasRenderingContext2D, map: HTMLCanvasElement, clear: HTMLCanvasElement, view: View, { width, height, wide, high }: Size) {
  const [scaleX, scaleY] = [wide / width, high / height];
  const deep = (BENDS * view.width) / (width - 2 * WIDE);
  // The parts meet at whole pixels. Anywhere else, the page behind the glass shows through as a dark line.
  const [rimX, rimY] = [Math.ceil(WIDE * scaleX), Math.ceil(WIDE * scaleY)];
  // Each part: where it comes from on the map, where it goes in the glass, and whether it is flipped
  const across = [
    [view.x, deep, 0, rimX, true],
    [view.x, view.width, rimX, wide - 2 * rimX, false],
    [view.x + view.width - deep, deep, wide - rimX, rimX, true],
  ] as const;
  const down = [
    [view.y, deep, 0, rimY, true],
    [view.y, view.height, rimY, high - 2 * rimY, false],
    [view.y + view.height - deep, deep, high - rimY, rimY, true],
  ] as const;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, wide, high);
  // Whole pixels again, and far enough in for the round corners
  const [bandX, bandY] = [Math.ceil(BAND * scaleX), Math.ceil(BAND * scaleY)];
  for (const pen of [g, spare]) {
    pen.save();
    clipToEdge(pen, [0, 0, wide, high], bandX, bandY);
  }
  across.forEach(([fromX, fromWide, x, partWide, isFlippedX]) =>
    down.forEach(([fromY, fromHigh, y, partHigh, isFlippedY]) => {
      g.setTransform(isFlippedX ? -1 : 1, 0, 0, isFlippedY ? -1 : 1, isFlippedX ? x + partWide : x, isFlippedY ? y + partHigh : y);
      g.drawImage(map, fromX * SMALL, fromY * SMALL, fromWide * SMALL, fromHigh * SMALL, 0, 0, partWide, partHigh);
    })
  );
  g.setTransform(1, 0, 0, 1, 0, 0);
  // The average of a few copies that are a little apart. The one in its place is below them, so it stays solid up to the edge.
  for (const apart of BLURS) {
    spare.globalAlpha = 1;
    spare.clearRect(0, 0, wide, high);
    spare.drawImage(g.canvas, 0, 0);
    [[-1, -0.4], [0.4, -1], [1, 0.4], [-0.4, 1]].forEach(([x, y], i) => {
      spare.globalAlpha = 1 / (i + 2);
      spare.drawImage(g.canvas, x * apart * scaleX, y * apart * scaleY);
    });
    g.clearRect(0, 0, wide, high);
    g.drawImage(spare.canvas, 0, 0);
  }
  g.fillStyle = view.tint;
  g.fillRect(0, 0, wide, high);
  g.globalCompositeOperation = "destination-out";
  g.drawImage(clear, 0, 0);
  g.globalCompositeOperation = "source-over";
  for (const pen of [g, spare]) pen.restore();
}

const createCanvas = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width: Math.round(width), height: Math.round(height) });

/** The whole map, small */
function shrinkMap(picture: HTMLImageElement): HTMLCanvasElement {
  const map = createCanvas(WORLD.width * SMALL, WORLD.height * SMALL);
  const g = map.getContext("2d");
  if (!g) return map;
  g.imageSmoothingQuality = "high";
  g.drawImage(picture, 0, 0, map.width, map.height);
  return map;
}

/** Finds out where things are on the map, but only for what crosses the edge of the window. Nothing else is in the glass. */
function createFinder(view: View, forest: HTMLElement) {
  const all = forest.getBoundingClientRect();
  const zoom = all.width / forest.offsetWidth || 1;
  const near = (CLEARS + BLURS[1]) / zoom;
  return (thing: Element) => {
    const rect = thing.getBoundingClientRect();
    const [x, y, wide, high] = [(rect.left - all.left) / zoom, (rect.top - all.top) / zoom, rect.width / zoom, rect.height / zoom];
    const isInside = x > view.x + near && y > view.y + near && x + wide < view.x + view.width - near && y + high < view.y + view.height - near;
    const isOutside = x > view.x + view.width || y > view.y + view.height || x + wide < view.x || y + high < view.y;
    return isInside || isOutside ? null : ([x * SMALL, y * SMALL, wide * SMALL, high * SMALL] as const);
  };
}

function addAnimals(g: CanvasRenderingContext2D, view: View, forest: HTMLElement) {
  const find = createFinder(view, forest);
  for (const animal of forest.querySelectorAll<HTMLCanvasElement>(".dq-crew canvas[data-live]")) {
    const place = find(animal);
    if (place) g.drawImage(animal, ...place);
  }
}

/** The cards and name tags of the camps, as plain shapes. It is too blurry to read there. */
function addCards(g: CanvasRenderingContext2D, view: View, forest: HTMLElement) {
  const find = createFinder(view, forest);
  for (const card of forest.querySelectorAll<HTMLElement>(".dq-camp-card:not(.dq-camp-card-off), .dq-camp-tag:not(.dq-camp-tag-off)")) {
    if (!find(card)) continue;
    const shown = Number(getComputedStyle(card).opacity);
    for (const shape of [card, ...card.querySelectorAll<HTMLElement>("*")]) {
      const { backgroundColor, borderTopLeftRadius } = getComputedStyle(shape);
      const place = find(shape);
      // See-through ones have no colour of their own.
      if (!place || /^rgba\(.*, 0\)$/.test(backgroundColor)) continue;
      const [x, y, wide, high] = place;
      g.globalAlpha = shown;
      g.fillStyle = backgroundColor;
      g.beginPath();
      g.roundRect(x, y, wide, high, Math.min(parseFloat(borderTopLeftRadius) * SMALL || 0, high / 2));
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** What is taken out of the glass: everything in the middle, and less and less towards its edge */
function createClearing({ width, height, wide, high }: Size): HTMLCanvasElement {
  const clear = createCanvas(wide, high);
  const g = clear.getContext("2d");
  if (!g) return clear;
  g.scale(wide / width, high / height);
  const STEPS = 24;
  let before = 0;
  for (let i = 1; i <= STEPS; i++) {
    const k = i / STEPS;
    const total = k * k * (3 - 2 * k);
    // Only from the edge of the map on, or the page behind it would show as a dark line. Every layer goes on top of the
    // ones before.
    const inset = WIDE + 1 + (CLEARS - 1) * k;
    g.globalAlpha = i === STEPS ? 1 : 1 - (1 - total) / (1 - before);
    before = total;
    g.beginPath();
    g.roundRect(inset, inset, width - 2 * inset, height - 2 * inset, Math.max(16, 28 + WIDE - inset));
    g.fill();
  }
  return clear;
}

/** Goes on top of the map, in the same box. */
export function GlassRim() {
  const ref = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const [frame, canvas] = [ref.current, canvasRef.current];
    const g = canvas?.getContext("2d");
    if (!frame || !canvas || !g) return;
    let loop = 0;
    let isOver = false;
    /** The map stays in view for a while when a camp opens. */
    const isHeld = () => document.documentElement.dataset.dqFlight !== undefined && frame.isConnected;
    let last = "";
    // To a part of a pixel, and as if the camera wasn't moving it. The first time is before the first drawing.
    let [width, height] = [frame.offsetWidth, frame.offsetHeight];
    const sizes = new ResizeObserver(([entry]) => ({ width, height } = entry.contentRect));
    sizes.observe(frame);
    let stopWatching = () => {};
    const picture = new Image();
    picture.src = CREW_MAP;
    picture.decode().then(
      () => {
        if (isOver) return;
        let map = shrinkMap(picture);
        let clear = createCanvas(1, 1);
        const spare = createCanvas(1, 1);
        const sparePen = spare.getContext("2d");
        // The phone can take the memory of these pictures back. Without the clearing, the glass would cover the whole map.
        let isWiped = false;
        const onWipe = () => {
          isWiped = true;
          canvas.style.visibility = "hidden";
        };
        const isLost = () => [canvas, map, clear, spare].some((one) => one.getContext("2d")?.isContextLost?.());
        const watchWipes = () => [canvas, map, clear, spare].forEach((one) => one.addEventListener("contextlost", onWipe));
        watchWipes();
        // The clouds as they were last drawn, and everything together
        const [sky, scene] = [createCanvas(map.width, map.height), createCanvas(map.width, map.height)];
        const [skyPen, scenePen] = [sky.getContext("2d"), scene.getContext("2d")];
        if (!skyPen || !scenePen || !sparePen) return;
        let hasMoved = false;
        /** The size of the glass that `clear` was made for */
        let clearedFor = "";
        let lookedAt = 0;
        stopWatching = watchSky((clouds) => {
          skyPen.clearRect(0, 0, sky.width, sky.height);
          skyPen.drawImage(clouds, 0, 0, sky.width, sky.height);
          hasMoved = true;
        });
        const run = () => {
          if (isOver && !isHeld()) {
            stopWatching();
            sizes.disconnect();
            return;
          }
          loop = window.requestAnimationFrame(run);
          const now = performance.now();
          if (now - lookedAt < LOOKS_MS) return;
          lookedAt = now;
          if (isLost()) onWipe();
          if (isWiped) {
            if (g.isContextLost?.()) return;
            map = shrinkMap(picture);
            clear = createCanvas(1, 1);
            watchWipes();
            if (isLost()) return;
            isWiped = false;
            last = "";
          }
          const view = getView(frame);
          if (!view?.width || !view.height) return;
          if (width <= 2 * WIDE || height <= 2 * WIDE) return;
          const key = view.tint + [view.x, view.y, view.width, width, height].map((v) => v.toFixed(1)).join();
          if (key === last && !(hasMoved && view.forest)) return;
          last = key;
          hasMoved = false;
          const size: Size = { width, height, wide: Math.round(width * SHARP), high: Math.round(height * SHARP) };
          const shape = `${width}x${height}`;
          if (shape !== clearedFor || clear.width !== size.wide) {
            clearedFor = shape;
            for (const one of [canvas, spare]) Object.assign(one, { width: size.wide, height: size.high });
            clear = createClearing(size);
            watchWipes();
          }
          if (view.forest) {
            // Only what the glass shows, and a bit more
            const band = ((BAND + 8) * view.width * SMALL) / (width - 2 * WIDE);
            const seen = [view.x * SMALL - 2, view.y * SMALL - 2, view.width * SMALL + 4, view.height * SMALL + 4] as const;
            scenePen.save();
            clipToEdge(scenePen, seen, band, band);
            scenePen.drawImage(map, 0, 0);
            addAnimals(scenePen, view, view.forest);
            scenePen.drawImage(sky, 0, 0);
            addCards(scenePen, view, view.forest);
            scenePen.restore();
          }
          paint(g, sparePen, view.forest ? scene : map, clear, view, size);
          if (!isLost()) canvas.style.visibility = "";
        };
        run();
      },
      // Without the picture there is no glass.
      () => undefined
    );
    return () => {
      isOver = true;
      if (isHeld()) return;
      window.cancelAnimationFrame(loop);
      stopWatching();
      sizes.disconnect();
    };
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className="dq-glass">
      <canvas ref={canvasRef} />
    </div>
  );
}
