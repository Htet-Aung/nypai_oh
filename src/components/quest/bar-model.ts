import { createSolid, Mesh, PLAIN, REST_TILT, type Corner, type Vec3 } from "@/components/quest/solid";

/**
 * The progress bar as a glass tube lying on its side, with liquid in it and the text on its back wall.
 * Gravity pulls to the left, so the liquid collects there and its surface marks the progress. Sizes are
 * in pixels.
 */

export const BAR_HEIGHT = 40;
export const BAR_VIEW_HEIGHT = 72;
export const BAR_MARGIN = 6;
const CORNER = 15;
const DEPTH = 24;
/** How far the front and the back round over. */
const FRONT_EDGE = 11;
const BACK_EDGE = 7;
const GLASS = 3;
const BACK_WALL = -(DEPTH / 2 - GLASS);
/** Seen from above, the back wall looks higher than the front. The text makes up for it. */
const TEXT_DROP = -BACK_WALL * Math.tan((-REST_TILT * Math.PI) / 180);
const CORNER_STEPS = 8;
const EDGE_STEPS = 8;

/** The outline: a point on the corner's circle, and the direction it faces. */
function getOutline(width: number) {
  const points: { x: number; y: number; dx: number; dy: number }[] = [];
  const corners = [[width - CORNER, CORNER, -90], [width - CORNER, BAR_HEIGHT - CORNER, 0], [CORNER, BAR_HEIGHT - CORNER, 90], [CORNER, CORNER, 180]];
  for (const [x, y, from] of corners) {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const turn = ((from + (i / CORNER_STEPS) * 90) * Math.PI) / 180;
      points.push({ x, y, dx: Math.cos(turn), dy: Math.sin(turn) });
    }
  }
  return points;
}

function buildBarMesh(width: number): Mesh {
  const mesh = new Mesh();
  const outline = getOutline(width);
  // From the middle of the face, over the front edge and down the side, to the middle of the back
  const rings: { inset: number; z: number; out: number; front: number }[] = [];
  for (let i = 0; i <= EDGE_STEPS; i++) {
    const turn = ((i / EDGE_STEPS) * Math.PI) / 2;
    rings.push({ inset: FRONT_EDGE * (1 - Math.sin(turn)), z: DEPTH / 2 - FRONT_EDGE * (1 - Math.cos(turn)), out: Math.sin(turn), front: Math.cos(turn) });
  }
  for (let i = 0; i <= EDGE_STEPS; i++) {
    const turn = ((i / EDGE_STEPS) * Math.PI) / 2;
    rings.push({ inset: BACK_EDGE * (1 - Math.cos(turn)), z: -DEPTH / 2 + BACK_EDGE * (1 - Math.sin(turn)), out: Math.cos(turn), front: -Math.sin(turn) });
  }

  const at = (ring: (typeof rings)[number], i: number): Corner => {
    const { x, y, dx, dy } = outline[i % outline.length];
    const reach = CORNER - ring.inset;
    return {
      p: [x + dx * reach, y + dy * reach, ring.z],
      n: [dx * ring.out, dy * ring.out, ring.front],
      c: [1, 1, 1],
      paint: PLAIN,
    };
  };
  for (let i = 0; i < outline.length; i++) {
    for (let r = 0; r < rings.length - 1; r++) mesh.quad(at(rings[r], i), at(rings[r], i + 1), at(rings[r + 1], i), at(rings[r + 1], i + 1));
  }
  // The flat face and back, in bands from the right side of the outline straight across to the left
  const across = outline.length - 1;
  for (const flat of [rings[0], rings[rings.length - 1]]) {
    for (let i = 0; i < outline.length / 2 - 1; i++) mesh.quad(at(flat, across - i), at(flat, i), at(flat, across - i - 1), at(flat, i + 1));
  }
  return mesh;
}

const n = (value: number) => value.toFixed(2);

// Looks into the glass from the front: adds up the liquid on the way to the back wall.
const FRAGMENT = `
precision highp float;
uniform sampler2D drawing;
uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 inkColor;
uniform float width; uniform float level; uniform float lean; uniform float swell; uniform float time;
varying vec3 normal; varying vec3 place; varying vec3 sight;
const float MIDDLE = ${n(BAR_HEIGHT / 2)};

/** How far a point is outside the glass's outline, less than 0 inside. */
float outside(vec2 at, float inset) {
  float radius = ${n(CORNER)} - inset;
  vec2 q = abs(at - vec2(width * 0.5, MIDDLE)) - vec2(width * 0.5, MIDDLE) + inset + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}
/** Where the liquid ends at this height and depth. */
float surface(vec2 at) {
  float wave = sin(at.x * 0.19 + time * 2.3 + at.y * 0.12) + 0.6 * sin(at.x * 0.33 - time * 3.1 + at.y * 0.2);
  return level + lean * (at.x - MIDDLE) / MIDDLE + wave * swell;
}

void main() {
  vec3 facing = normalize(normal);
  if (facing.z < 0.0) discard;

  // The way through: until the back wall, or the top or bottom of the glass
  float toBack = sight.z < -0.01 ? (${n(BACK_WALL)} - place.z) / sight.z : 1000.0;
  float toFront = sight.z > 0.01 ? (${n(-BACK_WALL)} - place.z) / sight.z : 1000.0;
  float toEdge = abs(sight.y) > 0.01 ? ((sight.y > 0.0 ? ${n(BAR_HEIGHT - GLASS)} : ${n(GLASS)}) - place.y) / sight.y : 1000.0;
  float way = clamp(min(min(toBack, toFront), toEdge), 0.0, 40.0);
  float wet = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 at = place + sight * way * (float(i) + 0.5) / 8.0;
    float inLiquid = 1.0 - smoothstep(-0.5, 0.5, at.x - surface(at.yz));
    wet += inLiquid * (1.0 - smoothstep(-0.6, 0.4, outside(at.xy, ${n(GLASS)}))) / 8.0;
  }
  vec3 back = place + sight * way;

  // The empty glass, and the liquid in front of it
  vec3 color = vec3(0.07, 0.11, 0.29);
  float cover = 0.72;
  float height = clamp(back.y / ${n(BAR_HEIGHT)}, 0.0, 1.0);
  vec3 liquid = mix(topColor, bottomColor, smoothstep(0.1, 0.95, height));
  color = mix(color, liquid, wet);
  cover = mix(cover, 0.97, wet);

  // The text on the back wall, bent a little by the liquid
  if (toBack <= toEdge + 0.5 && sight.z < -0.01) {
    float isUnder = 1.0 - smoothstep(-0.6, 0.6, back.x - surface(back.yz));
    vec2 bend = vec2(sin(back.y * 0.35 + time * 1.7), sin(back.x * 0.09 + time * 1.4)) * 0.35 * isUnder;
    float ink = texture2D(drawing, (back.xy + bend) / vec2(width, ${n(BAR_HEIGHT)})).a;
    color = mix(color, mix(vec3(1.0), mix(inkColor, liquid, 0.08), isUnder), ink);
    cover = max(cover, ink);
  }

  // Bubbles rise away from the left, where gravity pulls
  for (int i = 0; i < 6; i++) {
    float seed = float(i);
    float trip = fract(time * (0.05 + 0.013 * seed) + seed * 0.37);
    vec2 at = vec2(4.0 + trip * (level - 8.0), 9.0 + mod(seed * 9.7, 23.0) + sin(time * 1.6 + seed * 2.0) * 1.3);
    float size = 1.1 + mod(seed * 0.7, 1.3);
    float away = length(place.xy - at);
    float ring = (1.0 - smoothstep(0.0, 0.8, abs(away - size))) * 0.5 + (1.0 - smoothstep(size - 0.5, size, away)) * 0.16;
    color = mix(color, vec3(1.0), ring * wet * smoothstep(0.0, 0.1, trip) * (1.0 - smoothstep(0.9, 1.0, trip)));
  }

  // The bright line where the liquid meets the glass
  float rim = 1.0 - smoothstep(0.4, 1.7, abs(place.x - surface(place.yz)));
  color = mix(color, vec3(1.0), rim * 0.55 * (1.0 - smoothstep(-1.0, 0.0, outside(place.xy, ${n(GLASS)}))));

  // The glass itself: its edge, the light from above and a long reflection
  float edge = 1.0 - facing.z;
  float light = 0.42 * smoothstep(0.35, 1.0, edge) * (0.55 - 0.45 * facing.y);
  light += 0.1 * smoothstep(0.0, 0.25, edge) * step(facing.y, 0.0);
  float ends = smoothstep(10.0, 20.0, place.x) * (1.0 - smoothstep(width - 20.0, width - 10.0, place.x));
  light += 0.5 * ends * (1.0 - smoothstep(0.9, 2.1, abs(place.y - 7.0))) * step(0.0, place.z);
  light += 0.14 * ends * (1.0 - smoothstep(0.4, 1.4, abs(place.y - 33.5))) * step(0.0, place.z);
  color *= 1.0 - 0.35 * smoothstep(0.3, 1.0, edge) * max(facing.y, 0.0);
  color = mix(color, vec3(1.0), light);
  cover = max(cover, light);
  gl_FragColor = vec4(color * cover, cover);
}`;

export interface BarColors {
  /** The liquid, lit from above */
  top: string;
  bottom: string;
  /** The text behind the liquid */
  text: string;
}

export interface BarModel {
  canvas: HTMLCanvasElement;
  setLook: (text: string, font: string, colors: BarColors) => void;
  /** 0 to 100. The liquid flows there, or is there at once without motion. */
  setLevel: (percent: number) => void;
  /** Moves the liquid on and draws it. */
  tick: (now: number, degrees: number) => void;
  dispose: () => void;
}

const toRgb = (hex: string): Vec3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec3;
/** Small waves that never stop, and how much bigger they can get. */
const CALM = 0.55;
const MAX_LEAN = 11;

/** Null where WebGL isn't available. */
export function createBarModel(width: number, pixelsPerUnit: number, isStill: boolean): BarModel | null {
  const solid = createSolid({
    mesh: buildBarMesh(width),
    center: [width / 2, BAR_HEIGHT / 2, 0],
    view: [width + BAR_MARGIN * 2, BAR_VIEW_HEIGHT],
    drawingSize: [width, BAR_HEIGHT],
    pixelsPerUnit,
    fragment: FRAGMENT,
  });
  if (!solid) return null;
  solid.set("width", width);

  let target = 0;
  let level = 0;
  let flow = 0;
  let lean = 0;
  let leanSpeed = 0;
  let time = 0;
  let last: number | null = null;
  let lastDegrees = 0;

  return {
    canvas: solid.canvas,
    setLook(text, font, colors) {
      solid.paint(drawText(width, pixelsPerUnit, text, font));
      solid.set("topColor", ...toRgb(colors.top));
      solid.set("bottomColor", ...toRgb(colors.bottom));
      solid.set("inkColor", ...toRgb(colors.text));
    },
    setLevel(percent) {
      // A full bar has no surface left to see.
      target = percent >= 100 ? width + 14 : GLASS + ((width - GLASS * 2) * percent) / 100;
      if (isStill) level = target;
    },
    tick(now, degrees) {
      const seconds = Math.min(0.05, last === null ? 0 : (now - last) / 1000);
      last = now;
      if (!isStill) {
        time += seconds;
        // Two springs: the liquid runs to its level, and turning the card or flowing makes it slosh.
        flow += ((target - level) * 26 - flow * 7) * seconds;
        level += flow * seconds;
        leanSpeed += (-lean * 70 - leanSpeed * 2.6 + flow * 1.1) * seconds + (degrees - lastDegrees) * 0.45;
        lean = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, lean + leanSpeed * seconds));
      }
      lastDegrees = degrees;
      solid.set("time", time);
      solid.set("level", level);
      solid.set("lean", lean);
      solid.set("swell", CALM + Math.min(1.6, Math.abs(leanSpeed) * 0.012));
      solid.draw(degrees);
    },
    dispose: solid.dispose,
  };
}

function drawText(width: number, pixelsPerUnit: number, text: string, font: string): HTMLCanvasElement {
  const drawing = document.createElement("canvas");
  drawing.width = Math.round(width * pixelsPerUnit);
  drawing.height = Math.round(BAR_HEIGHT * pixelsPerUnit);
  const pen = drawing.getContext("2d");
  if (!pen) return drawing;
  pen.scale(drawing.width / width, drawing.height / BAR_HEIGHT);
  pen.font = font;
  pen.textAlign = "center";
  pen.fillStyle = "#fff";
  const { actualBoundingBoxAscent: ascent } = pen.measureText("H");
  pen.fillText(text, width / 2, (BAR_HEIGHT + ascent) / 2 + TEXT_DROP);
  return drawing;
}
