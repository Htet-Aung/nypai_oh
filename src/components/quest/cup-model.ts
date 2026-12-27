import type { CupTone } from "@/components/quest/ScoreCup";
import { createSolid, DRAWING, DRAWING_BEHIND, Mesh, OUTLINE, PLAIN as PLAIN_COLOR, SIDE, type Corner, type Solid, type Vec3 } from "@/components/quest/solid";

/**
 * The prize cup as a 3D model: half of a round cup with a flat back, or a whole one that can spin. The flat drawing is projected
 * onto it from the front, so it has the same colours and details.
 * Sizes are in the 64 units the cups are drawn in, with y pointing down.
 */

interface CupShape {
  /** Straight round parts */
  rings: [top: number, bottom: number, radius: number][];
  /** Straight down to `bend`, then curving in to its bottom */
  bowl: { top: number; bend: number; bottom: number; radius: number };
  opening: [y: number, radius: number];
  foot: [y: number, radius: number];
  /** At the very sides, where a painted one would be stretched. */
  balls?: { points: [x: number, y: number][]; radius: number; color: string };
  rimColor: string;
  footColor: string;
}

const PLAIN: Omit<CupShape, "rimColor"> = {
  rings: [[6.9, 12.7, 22], [40, 48, 5.6], [46.9, 56.1, 13]],
  bowl: { top: 9.5, bend: 20, bottom: 42, radius: 20 },
  opening: [6.9, 22],
  foot: [55.8, 11],
  footColor: "#1f2f8f",
};

const SHAPES: Record<CupTone, CupShape> = {
  empty: { ...PLAIN, rimColor: "#6377bb" },
  bronze: { ...PLAIN, rimColor: "#e8a878" },
  silver: {
    rings: [[4.3, 10.1, 22.5], [42, 48, 5.4], [46.5, 51.3, 10.5], [49.5, 58.1, 15]],
    bowl: { top: 8, bend: 19.5, bottom: 43.5, radius: 20 },
    opening: [4.3, 22.5],
    foot: [57.8, 13],
    rimColor: "#eef3ff",
    footColor: "#1f2f8f",
  },
  gold: {
    rings: [[0, 10, 19.5], [9.5, 14.7, 20.5], [42, 48, 5.4], [45.9, 50.1, 9.5], [48.5, 54.7, 13.5], [53.1, 58.5, 16.5]],
    bowl: { top: 12.5, bend: 20.5, bottom: 43.5, radius: 18.5 },
    opening: [9.6, 20],
    foot: [58.2, 15],
    balls: { points: [[13, 4.6], [51, 4.6]], radius: 1.7, color: "#5673ff" },
    rimColor: "#ffe07a",
    footColor: "#a86200",
  },
};

const ROW = 0.5;
const EDGE = 0.01;
/** Nothing sticks out from the body below this. */
const HANDLES_END = 37;
const BALL_STEPS = 12;
/** Steps around half a cup */
const AROUND = 28;
/** Slightly flatter than a true half circle, which suits its small size. */
const DEPTH_RATIO = 0.85;
/** The cup turns around the middle of its depth, like the bar beside it. */
const MIDDLE_Z = 8;
/** The canvas is this many units wide, leaving room for the cup to swing around in. */
export const MODEL_UNITS = 92;

function radiusAt({ rings, bowl }: CupShape, y: number): number {
  let radius = 0;
  for (const [top, bottom, r] of rings) if (y >= top && y <= bottom) radius = Math.max(radius, r);
  if (y >= bowl.top && y <= bowl.bottom) {
    const down = Math.max(0, (y - bowl.bend) / (bowl.bottom - bowl.bend));
    radius = Math.max(radius, bowl.radius * Math.sqrt(1 - down * down));
  }
  return radius;
}

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function buildMesh(shape: CupShape, isWhole: boolean): Mesh {
  const mesh = new Mesh();
  const quad = mesh.quad.bind(mesh);
  const WHITE: Vec3 = [1, 1, 1];
  const steps = isWhole ? AROUND * 2 : AROUND;
  const depth = isWhole ? 1 : DEPTH_RATIO;
  const turnAt = (i: number) => (i / AROUND - 0.5) * Math.PI;

  /** The flat drawing left and right of the body, from `gap` away from it. */
  const besideBody = (gap: number, at: (x: number, y: number) => Corner) => {
    for (let y = shape.rings[0][0]; y < HANDLES_END; y += ROW) {
      // Follows the body's curve, except where that jumps from one part to the next
      const [a, b] = [radiusAt(shape, y + EDGE) + gap, radiusAt(shape, y + ROW - EDGE) + gap];
      const [from, to] = Math.abs(a - b) > 1.5 ? [Math.max(a, b), Math.max(a, b)] : [a, b];
      quad(at(0, y), at(32 - from, y), at(0, y + ROW), at(32 - to, y + ROW));
      quad(at(32 + from, y), at(64, y), at(32 + to, y + ROW), at(64, y + ROW));
    }
  };

  // Handles and wings: the drawing itself, with plain dark metal behind it for thickness.
  const metal = toRgb(shape.rimColor).map((v) => v * (isWhole ? 0.86 : 0.37)) as Vec3;
  const plates = isWhole ? Array.from({ length: 25 }, (_, i) => i / 10 - 1.2) : [-3.2, -2.4, -1.6, -0.8, 0];
  plates.forEach((z, i) => {
    const isBack = isWhole && i === 0;
    const isPainted = isBack || i === plates.length - 1;
    const paint = isBack ? DRAWING_BEHIND : isPainted ? DRAWING : OUTLINE;
    const at = (x: number, y: number): Corner => ({ p: [x, y, z], n: [0, 0, isBack ? -1 : 1], c: isPainted ? WHITE : metal, paint });
    if (!isWhole) {
      quad(at(0, 0), at(64, 0), at(0, 64), at(64, 64));
      return;
    }
    // Seen from the side, only the handles may have thickness. Next to the body it would show as a stripe.
    besideBody(0.9, at);
  });
  if (isWhole) {
    // Joins the handles to the body. It stops there, or the open crown would show a flat copy of itself inside.
    for (const [z, paint] of [[0.02, DRAWING], [-0.02, DRAWING_BEHIND]]) {
      besideBody(-0.4, (x, y) => ({ p: [x, y, z], n: [0, 0, Math.sign(z)], c: WHITE, paint }));
    }
  }

  // The round front, row by row. Rows also start right before and after every edge, to keep those sharp.
  const edges = [...shape.rings.flatMap(([top, bottom]) => [top, bottom]), shape.bowl.top, shape.bowl.bottom];
  const rows = [...Array.from({ length: 60 / ROW }, (_, i) => i * ROW), ...edges.flatMap((y) => [y - EDGE, y + EDGE])]
    .sort((p, q) => p - q)
    // Straight parts need no rows in between.
    .filter((y, i, all) => i === 0 || i === all.length - 1 || radiusAt(shape, all[i - 1]) !== radiusAt(shape, y) || radiusAt(shape, all[i + 1]) !== radiusAt(shape, y));
  for (let row = 0; row < rows.length - 1; row++) {
    const [y, nextY] = [rows[row], rows[row + 1]];
    const [top, bottom] = [radiusAt(shape, y), radiusAt(shape, nextY)];
    // The very top and bottom are closed off below.
    if (nextY === y || top === 0 || bottom === 0) continue;
    const slope = Math.max(-20, Math.min(20, (bottom - top) / (nextY - y)));
    const length = Math.hypot(1, slope);
    const corner = (atY: number, radius: number, i: number, paint: number): Corner => {
      const turn = turnAt(i);
      return {
        p: [32 + radius * Math.sin(turn), atY, radius * Math.cos(turn) * depth],
        n: [Math.sin(turn) / length, -slope / length, Math.cos(turn) / length],
        c: WHITE,
        paint: paint + SIDE * Math.abs(Math.sin(turn)),
      };
    };
    for (let i = 0; i < steps; i++) {
      const paint = i < AROUND ? DRAWING : DRAWING_BEHIND;
      quad(corner(y, top, i, paint), corner(y, top, i + 1, paint), corner(nextY, bottom, i, paint), corner(nextY, bottom, i + 1, paint));
    }
  }

  // Circles, or half ones, lying flat: the opening with its rim, and the underside of the foot
  const ring = (y: number, inner: number, outer: number, up: number, from: string, to: string) => {
    const at = (radius: number, i: number, color: string): Corner => {
      const turn = turnAt(i);
      return { p: [32 + radius * Math.sin(turn), y, radius * Math.cos(turn) * depth], n: [0, up, 0], c: toRgb(color), paint: PLAIN_COLOR };
    };
    for (let i = 0; i < steps; i++) quad(at(inner, i, from), at(inner, i + 1, from), at(outer, i, to), at(outer, i + 1, to));
  };
  const { balls } = shape;
  for (const [x, y] of balls?.points ?? []) {
    const { radius, color } = balls!;
    const at = (down: number, i: number): Corner => {
      const [tilt, turn] = [(down / BALL_STEPS) * Math.PI, (i / BALL_STEPS) * Math.PI * 2];
      const n: Vec3 = [Math.sin(tilt) * Math.sin(turn), -Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)];
      return { p: [x + n[0] * radius, y + n[1] * radius, n[2] * radius], n, c: toRgb(color), paint: PLAIN_COLOR };
    };
    for (let down = 0; down < BALL_STEPS; down++) {
      for (let i = 0; i < BALL_STEPS; i++) quad(at(down, i), at(down, i + 1), at(down + 1, i), at(down + 1, i + 1));
    }
  }

  const [openY, openRadius] = shape.opening;
  ring(openY, 0, openRadius * 0.88, -1, "#060a1c", "#1d2852");
  ring(openY, openRadius * 0.88, openRadius, -1, shape.rimColor, shape.rimColor);
  const [footY, footRadius] = shape.foot;
  ring(footY, 0, footRadius, 1, shape.footColor, shape.footColor);
  return mesh;
}

const meshes = new Map<string, Mesh>();

function getMesh(tone: CupTone, isWhole: boolean): Mesh {
  const key = `${tone} ${isWhole}`;
  const mesh = meshes.get(key) ?? buildMesh(SHAPES[tone], isWhole);
  meshes.set(key, mesh);
  return mesh;
}

/** Null where WebGL isn't available. */
export function createCupModel(tone: CupTone, pixelsPerUnit: number, isWhole = false): Solid | null {
  return createSolid({
    mesh: getMesh(tone, isWhole),
    center: [32, 32, isWhole ? 0 : MIDDLE_Z],
    view: [MODEL_UNITS, MODEL_UNITS],
    drawingSize: [64, 64],
    pixelsPerUnit,
  });
}

/** Turns the drawing of a cup into a picture, without its score, shadow and moving parts. */
export async function loadCupPicture(svg: SVGSVGElement, pixels: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.querySelectorAll("text, .dq-twinkle, [data-ground], [data-ball]").forEach((part) => part.remove());
  copy.setAttribute("width", String(pixels));
  copy.setAttribute("height", String(pixels));
  const image = new Image(pixels, pixels);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

/** The picture with the score written on it, in the page's own font. */
export function drawCupFace(picture: HTMLImageElement, score: SVGTextElement): HTMLCanvasElement {
  const face = document.createElement("canvas");
  const pixels = picture.width;
  face.width = face.height = pixels;
  const unit = pixels / 64;
  const pen = face.getContext("2d");
  if (!pen) return face;
  pen.drawImage(picture, 0, 0, pixels, pixels);
  pen.font = `700 ${Number(score.getAttribute("font-size")) * unit}px ${getComputedStyle(score).fontFamily}`;
  pen.textAlign = "center";
  pen.fillStyle = score.getAttribute("fill") ?? "#000";
  pen.fillText(score.textContent ?? "", 32 * unit, Number(score.getAttribute("y")) * unit);
  return face;
}
