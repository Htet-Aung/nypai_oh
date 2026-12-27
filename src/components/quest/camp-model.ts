import type { ClayIconName } from "@/components/quest/ClayIcons";
import { createSolid, Mesh, type Corner, type Solid, type Vec3 } from "@/components/quest/solid";

/**
 * The camp icons as 3D clay models, for when their camp opens and for the question page. They are built from
 * the shapes and colours of the icons' first drawings, in the same 64 units with y pointing down, so
 * a model facing the player fits where the drawing was. ClayIcon shows pictures of them.
 */

/** Surfaces */
const CLAY = 0;
const GLASS = 1;
const GLOW = 2;
/** Added to the surface of a part that moves by itself: the needle and the coin. */
const LOOSE = 10;

const AROUND = 40;
const TAU = Math.PI * 2;

type Point = [x: number, y: number];
type Place = (v: Vec3, isDirection: boolean) => Vec3;

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec3;
const unit = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** Presses shapes into one mesh, in the colour, surface and place that are set at that moment. */
class Clay extends Mesh {
  private color: Vec3 = [1, 1, 1];
  private paint = CLAY;
  place: Place = (v) => v;

  use(color: string, surface = CLAY) {
    this.color = toRgb(color);
    this.paint = surface;
    return this;
  }

  private corner(p: Vec3, n: Vec3): Corner {
    return { p: this.place(p, false), n: this.place(unit(n), true), c: this.color, paint: this.paint };
  }

  /** A surface of `rows` by `columns`, where `at` gives each point and the way it faces. */
  sheet(rows: number, columns: number, at: (row: number, column: number) => [p: Vec3, n: Vec3]) {
    const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: columns + 1 }, (_, c) => this.corner(...at(r, c))));
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) this.quad(grid[r][c], grid[r][c + 1], grid[r + 1][c], grid[r + 1][c + 1]);
  }

  /** A flat face with hard edges. */
  facet(a: Vec3, b: Vec3, c: Vec3, away: Vec3) {
    const [u, v] = [b, c].map((q) => q.map((value, i) => value - a[i]) as Vec3);
    let n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * away[0] + n[1] * away[1] + n[2] * away[2] < 0) n = [-n[0], -n[1], -n[2]];
    this.quad(this.corner(a, n), this.corner(b, n), this.corner(c, n), this.corner(c, n));
  }

  ball([x, y, z]: Vec3, rx: number, ry = rx, rz = rx) {
    const [rows, columns] = rx < 3 ? [8, 16] : [18, AROUND];
    this.sheet(rows, columns, (r, c) => {
      const [down, turn] = [(r / rows) * Math.PI, (c / columns) * TAU];
      const n: Vec3 = [Math.sin(down) * Math.sin(turn), -Math.cos(down), Math.sin(down) * Math.cos(turn)];
      return [[x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], [n[0] / rx, n[1] / ry, n[2] / rz]];
    });
  }

  /** A line with round ends. */
  stick(a: Vec3, b: Vec3, radius: number) {
    const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const side = unit(Math.abs(along[2]) < 0.9 ? [along[1], -along[0], 0] : [0, along[2], -along[1]]);
    const up: Vec3 = [along[1] * side[2] - along[2] * side[1], along[2] * side[0] - along[0] * side[2], along[0] * side[1] - along[1] * side[0]];
    this.sheet(1, 16, (r, c) => {
      const turn = (c / 16) * TAU;
      const n = side.map((v, i) => v * Math.cos(turn) + up[i] * Math.sin(turn)) as Vec3;
      return [(r ? b : a).map((v, i) => v + n[i] * radius) as Vec3, n];
    });
    this.ball(a, radius);
    this.ball(b, radius);
  }

  /** Turned on a wheel around the line x = `x`. The profile runs from top to bottom. */
  turned(x: number, profile: [y: number, radius: number][]) {
    this.sheet(profile.length - 1, AROUND, (r, c) => {
      const [[y0, r0], [y1, r1]] = [profile[Math.max(0, r - 1)], profile[Math.min(profile.length - 1, r + 1)]];
      const [y, radius] = profile[r];
      const turn = (c / AROUND) * TAU;
      return [[x + radius * Math.sin(turn), y, radius * Math.cos(turn)], [Math.sin(turn) * (y1 - y0), r0 - r1, Math.cos(turn) * (y1 - y0)]];
    });
  }

  /** A flat shape with thickness, rounded edges and a slightly domed front and back. */
  slab(outline: Point[], back: number, front: number, round: number, dome = 0) {
    const count = outline.length;
    const middle = outline.reduce<Point>(([x, y], [px, py]) => [x + px / count, y + py / count], [0, 0]);
    const area = outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % count][1] - outline[(i + 1) % count][0] * y, 0);
    const outward = outline.map((_, i): Point => {
      const [a, b] = [outline[(i + count - 1) % count], outline[(i + 1) % count]];
      const [dx, dy] = [(b[1] - a[1]) * Math.sign(area), (a[0] - b[0]) * Math.sign(area)];
      const length = Math.hypot(dx, dy) || 1;
      return [dx / length, dy / length];
    });
    const [EDGE, TOP] = [7, 6];
    for (const way of [1, -1]) {
      const face = way > 0 ? front : back;
      const middleZ = (front + back) / 2;
      this.sheet(EDGE + TOP + 1, count, (r, c) => {
        const [i, [nx, ny]] = [c % count, outward[c % count]];
        // Straight from the middle, over the edge, then across the face
        if (r === 0) return [[outline[i][0], outline[i][1], middleZ], [nx, ny, 0]];
        const turn = (Math.min(1, (r - 1) / EDGE) * Math.PI) / 2;
        const inset = round * (1 - Math.cos(turn));
        const p: Point = [outline[i][0] - nx * inset, outline[i][1] - ny * inset];
        const across = Math.max(0, (r - 1 - EDGE) / TOP);
        const slope = ((2 * dome) / (Math.hypot(p[0] - middle[0], p[1] - middle[1]) || 1)) * (1 - across) * Math.min(1, across * 3);
        return [
          [p[0] + (middle[0] - p[0]) * across, p[1] + (middle[1] - p[1]) * across, face - way * round * (1 - Math.sin(turn)) + way * dome * (1 - (1 - across) ** 2)],
          [nx * (Math.cos(turn) + slope), ny * (Math.cos(turn) + slope), way * Math.sin(turn)],
        ];
      });
    }
  }
}

const circle = (x: number, y: number, radius: number): Point[] =>
  Array.from({ length: AROUND }, (_, i) => [x + radius * Math.cos((i / AROUND) * TAU), y + radius * Math.sin((i / AROUND) * TAU)]);

const roundedBox = (x: number, y: number, width: number, height: number, corner: number): Point[] =>
  [[x + width - corner, y + height - corner], [x + corner, y + height - corner], [x + corner, y + corner], [x + width - corner, y + corner]].flatMap(([cx, cy], q) =>
    Array.from({ length: 11 }, (_, i): Point => {
      const turn = ((q + i / 10) * Math.PI) / 2;
      return [cx + corner * Math.cos(turn), cy + corner * Math.sin(turn)];
    })
  );

const curve = (a: Point, b: Point, c: Point, d: Point, steps = 14): Point[] =>
  Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]) as Point;
  });

/** Evenly spaced points along a closed shape, with its corners softened a little. */
function soften(shape: Point[], count = 96, rounds = 2): Point[] {
  const lengths = shape.map(([x, y], i) => Math.hypot(shape[(i + 1) % shape.length][0] - x, shape[(i + 1) % shape.length][1] - y));
  const total = lengths.reduce((a, b) => a + b, 0);
  let points = Array.from({ length: count }, (_, k): Point => {
    let left = (k / count) * total;
    let i = 0;
    while (i < shape.length - 1 && left > lengths[i]) left -= lengths[i++];
    const [a, b, t] = [shape[i], shape[(i + 1) % shape.length], left / (lengths[i] || 1)];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
  for (let round = 0; round < rounds; round++) {
    points = points.map(([x, y], i) => {
      const [a, b] = [points[(i + count - 1) % count], points[(i + 1) % count]];
      return [(a[0] + b[0] + 2 * x) / 4, (a[1] + b[1] + 2 * y) / 4];
    });
  }
  return points;
}

/** Turns what is placed around a point: forwards by `tip`, or around itself by `spin`. */
function turnedAround([cx, cy, cz]: Vec3, tip: number, spin = 0): Place {
  const [st, ct, ss, cs] = [Math.sin(tip), Math.cos(tip), Math.sin(spin), Math.cos(spin)];
  return ([px, py, pz], isDirection) => {
    const [x, y, z] = isDirection ? [px, py, pz] : [px - cx, py - cy, pz - cz];
    const [x1, z1] = [x * cs + z * ss, z * cs - x * ss];
    const turned: Vec3 = [x1, y * ct - z1 * st, y * st + z1 * ct];
    return isDirection ? turned : [turned[0] + cx, turned[1] + cy, turned[2] + cz];
  };
}

const COIN: Vec3 = [38.3, 30, 14];

const SHAPES: Partial<Record<ClayIconName, (clay: Clay) => void>> = {
  robot(clay) {
    clay.use("#7fe3f7").stick([32, 18, 0], [32, 9, 0], 1.6);
    clay.use("#ffc83a").ball([32, 8, 0], 4.2);
    clay.use("#36d0f0");
    clay.ball([10.8, 34, 0], 4.8, 5.2, 5.2);
    clay.ball([53.2, 34, 0], 4.8, 5.2, 5.2);
    clay.slab(roundedBox(11, 16, 42, 36, 15), -14, 14, 12.5, 0.6);
    clay.use("#16244f", GLASS).slab(roundedBox(17, 24, 30, 19, 9.4), 10, 17.6, 2.4, 0.8);
    clay.use("#8ff5ff", GLOW);
    clay.ball([25.5, 33.5, 18], 3.6, 3.6, 1.8);
    clay.ball([38.5, 33.5, 18], 3.6, 3.6, 1.8);
    clay.use("#1786ad").stick([27.4, 47, 12.4], [36.6, 47, 12.4], 1.2);
  },
  shield(clay) {
    const point = (x: number, top: number, side: number, low: number, tip: number): Point[] => [
      [32, top], [32 + x, side], [32 + x, low],
      ...curve([32 + x, low], [32 + x, low + 12.4], [32 + x * 0.59, tip - 4.2], [32, tip]),
      ...curve([32, tip], [32 - x * 0.59, tip - 4.2], [32 - x, low + 12.4], [32 - x, low]),
      [32 - x, side],
    ];
    clay.use("#ffd34d").slab(soften(point(20, 6, 13.5, 28.3, 55)), -6.5, 6.5, 4);
    clay.use("#6d84ff").slab(soften(point(15.6, 11, 17, 28.7, 50)), -8.5, 8.5, 3, 3);
    clay.use("#16205a");
    clay.slab(circle(32, 27.5, 5), -12, 12, 0.7);
    clay.slab(soften([[30, 30], [34, 30], [35.8, 39.5], [28.2, 39.5]], 40, 1), -11.9, 11.9, 0.7);
  },
  coins(clay) {
    // The pile lies flat, seen a little from above.
    for (const y of [45.4, 38.4]) {
      clay.place = turnedAround([22, y, 0], Math.PI / 2 - 0.44);
      clay.use("#f5b52a").slab(circle(22, y, 14), -2.6, 2.6, 1.3);
      clay.use("#ffcd3c").slab(circle(22, y, 10.8), -3, 3, 0.6);
    }
    clay.place = (v) => v;
    const [x, y, z] = COIN;
    clay.use("#ffcd3c", LOOSE).slab(circle(x, y, 15.4), z - 3, z + 3, 1.8);
    clay.use("#d9920a", LOOSE).slab(circle(x, y, 11.6), z - 3.3, z + 3.3, 0.4);
    clay.use("#ffcd3c", LOOSE).slab(circle(x, y, 9.8), z - 3.6, z + 3.6, 0.4);
    const star = Array.from({ length: 10 }, (_, i): Point => {
      const [turn, reach] = [(i / 10) * TAU, i % 2 ? 3.6 : 7.5];
      return [x + Math.sin(turn) * reach, y - Math.cos(turn) * reach];
    });
    clay.use("#fff3c2", LOOSE).slab(soften(star, 60, 1), z - 4.1, z + 4.1, 0.4, 0.3);
  },
  cloud(clay) {
    const puffs: [x: number, y: number, r: number][] = [[17.4, 38.6, 10.4], [46.4, 38.4, 10.6], [32, 30.4, 15.4]];
    clay.use("#d9e6ff");
    for (const [x, y, r] of puffs) clay.ball([x, y, 0], r);
    clay.stick([17.4, 38.6, 0], [46.4, 38.6, 0], 10.4);
    // The code follows the round front, and is on the back too.
    const depth = (x: number, y: number) =>
      Math.max(Math.sqrt(Math.max(0, 108 - (y - 38.6) ** 2)), ...puffs.map(([px, py, r]) => Math.sqrt(Math.max(0, r * r - (x - px) ** 2 - (y - py) ** 2))));
    clay.use("#ff9f43");
    for (const way of [1, -1]) {
      const line = (from: Point, to: Point, radius: number) => {
        const at = (t: number): Vec3 => {
          const [x, y] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
          return [way > 0 ? x : 64 - x, y, way * (depth(way > 0 ? x : 64 - x, y) + 0.6)];
        };
        for (let i = 0; i < 5; i++) clay.stick(at(i / 5), at((i + 1) / 5), radius);
      };
      line([26.5, 31], [21, 36.5], 2.1);
      line([21, 36.5], [26.5, 42], 2.1);
      line([37.5, 31], [43, 36.5], 2.1);
      line([43, 36.5], [37.5, 42], 2.1);
      line([34, 29.5], [30, 43.5], 1.7);
    }
  },
  compass(clay) {
    clay.use("#36dd9c").slab(circle(32, 31, 23), -7, 3, 4);
    // The raised rim around the dial
    clay.sheet(16, AROUND, (r, c) => {
      const [turn, over] = [(c / AROUND) * TAU, (r / 16) * TAU];
      const [out, front] = [Math.cos(over), Math.sin(over)];
      const reach = 19.8 + out * 3.2;
      return [[32 + Math.cos(turn) * reach, 31 + Math.sin(turn) * reach, 3 + front * 4.5], [Math.cos(turn) * out, Math.sin(turn) * out, front * 0.75]];
    });
    clay.use("#14235a", GLASS).slab(circle(32, 31, 17), 0, 3.8, 0.3);
    clay.use("#eafff6").ball([32, 11.2, 7.2], 1.8, 1.8, 1);
    const half = (color: string, tip: number) => {
      clay.use(color, LOOSE);
      for (const side of [-1, 1]) {
        const [top, wide, ridge]: Vec3[] = [[32, tip, 5], [32 + side * 4.6, 31, 5], [32, 31, 8.2]];
        clay.facet(top, wide, ridge, [side, 0, 1]);
        clay.facet(top, wide, [32, 31, 5], [0, 0, -1]);
      }
    };
    half("#ff5d7d", 16.5);
    half("#eef3ff", 45.5);
    clay.use("#ffcf3f", LOOSE).ball([32, 31, 7.6], 2.6);
  },
  rocket(clay) {
    const side = curve([0, 5], [9, 12], [12, 23], [10, 39], 28).map(([radius, y]): [number, number] => [y, radius]);
    const body = side.filter(([y]) => y > 17.5);
    clay.use("#ff5d7d").turned(32, [[5, 0.01], ...side.filter(([y]) => y <= 17.5), body[0]]);
    clay.use("#e3e9ff").turned(32, [...body, [43, 8.4], [46, 7]]);
    clay.use("#3a4a86").turned(32, [[45.5, 6.4], [48, 5.6], [48.2, 5], [46, 0.01]]);
    clay.use("#ff5d7d");
    // The third one is at the back.
    for (const spin of [0, Math.PI, Math.PI / 2]) {
      clay.place = turnedAround([32, 0, 0], 0, spin);
      clay.slab(soften([[38, 31], [42, 34], [50, 43], [48, 48], [38, 41.5]], 56, 1), -1.9, 1.9, 1.7);
    }
    clay.place = (v) => v;
    clay.use("#26356f").slab(circle(32, 27, 6), 7, 11.8, 1.2);
    clay.use("#4cc9ff", GLASS).ball([32, 27, 11.4], 4.4, 4.4, 2);
  },
  gem(clay) {
    const at = (k: number, y: number, radius: number): Vec3 => [32 + Math.cos((k * TAU) / 8) * radius, y, Math.sin((k * TAU) / 8) * radius];
    for (let k = 0; k < 8; k++) {
      const away: Vec3 = [Math.cos(((k + 0.5) * TAU) / 8), 0, Math.sin(((k + 0.5) * TAU) / 8)];
      const [a, b, c, d] = [at(k, 14, 15), at(k + 1, 14, 15), at(k, 27, 24), at(k + 1, 27, 24)];
      clay.use(k % 2 ? "#a493ff" : "#8f7cff", GLASS);
      clay.facet(a, b, c, away);
      clay.facet(b, d, c, away);
      clay.use(k % 2 ? "#8470f5" : "#9a88ff", GLASS).facet(c, d, [32, 54, 0], away);
      clay.use("#c9bcff", GLASS).facet(a, b, [32, 14, 0], [0, -1, 0]);
    }
  },
};

const VERTEX = `
attribute vec3 p; attribute vec3 n; attribute vec3 c; attribute float paint;
uniform float angle; uniform float spin; uniform vec3 center; uniform vec2 view;
uniform vec3 pivot; uniform float partSpin; uniform float partRoll; uniform float partUp;
varying vec3 normal; varying vec3 color; varying float kind; varying vec2 spot;
vec3 around(vec3 v, float a) { return vec3(v.x * cos(a) + v.z * sin(a), v.y, v.z * cos(a) - v.x * sin(a)); }
vec3 roll(vec3 v, float a) { return vec3(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a), v.z); }
vec3 tip(vec3 v, float a) { return vec3(v.x, v.y * cos(a) - v.z * sin(a), v.y * sin(a) + v.z * cos(a)); }
void main() {
  vec3 at = p; vec3 facing = n; kind = paint;
  if (paint > 9.5) {
    kind = paint - ${LOOSE}.0;
    at = roll(around(p - pivot, partSpin), partRoll) + pivot - vec3(0.0, partUp, 0.0);
    facing = roll(around(n, partSpin), partRoll);
  }
  at = tip(around(at - center, spin), angle); normal = tip(around(facing, spin), angle);
  color = c; spot = at.xy;
  // What is closer looks a little bigger.
  gl_Position = vec4(at.x * 2.0 / view.x, -at.y * 2.0 / view.y, -at.z / view.y, 1.0 - at.z / 300.0);
}`;

/** Clay in light from the top left, like the drawings. The colours turn to a richer shade, not to grey. */
const FRAGMENT = `
precision mediump float;
varying vec3 normal; varying vec3 color; varying float kind; varying vec2 spot;
void main() {
  vec3 n = normalize(normal);
  float light = dot(n, vec3(-0.42, -0.6, 0.68)) * 0.5 + 0.5 - (spot.x + spot.y) * 0.0022;
  vec3 dark = pow(color, vec3(1.9)) * 0.76;
  vec3 lit = mix(dark, color, smoothstep(0.12, 0.7, light));
  // Dark parts stay dark.
  lit = mix(lit, mix(color, vec3(1.0), 0.7 * max(color.r, max(color.g, color.b))), smoothstep(0.78, 1.0, light) * 0.75);
  // Light from behind along the edges, and a soft reflection
  lit += color * 0.28 * pow(1.0 - max(n.z, 0.0), 3.0);
  float gloss = max(dot(n, vec3(-0.27, -0.38, 0.885)), 0.0);
  float shine = 0.38 * pow(gloss, 46.0);
  if (kind > 0.5) shine = 0.6 * pow(gloss, 90.0) + 0.1 * smoothstep(0.93, 0.96, gloss);
  if (kind > 1.5) { lit = color * (0.94 + 0.1 * n.z); shine = 0.0; }
  gl_FragColor = vec4(mix(min(lit, vec3(1.0)), vec3(1.0), shine), 1.0);
}`;

/** The canvas is this many units wide and high, with the drawing's 64 in the middle, so parts can fly up. */
export const CAMP_VIEW = 116;

const meshes = new Map<ClayIconName, Mesh>();

/** The icons that have a model */
export const CAMP_MODELS = Object.keys(SHAPES) as ClayIconName[];

/** Builds the shape of an icon, which is the slow part of making its model. */
export function prepareCampModel(icon: ClayIconName): Mesh | null {
  const shape = SHAPES[icon];
  const ready = meshes.get(icon);
  if (ready || !shape) return ready ?? null;
  const clay = new Clay();
  shape(clay);
  meshes.set(icon, clay);
  return clay;
}

/** Null for icons without a model, and where WebGL isn't available. */
let spare: { icon: ClayIconName; model: Solid } | null = null;

/** Keeps a model for the next one who needs it, because building one takes a phone a moment. */
export function passOnCampModel(icon: ClayIconName, model: Solid) {
  spare?.model.dispose();
  spare = { icon, model };
}

export function takeCampModel(icon: ClayIconName): Solid | null {
  if (spare?.icon !== icon) return null;
  const { model } = spare;
  spare = null;
  return model;
}

export function createCampModel(icon: ClayIconName, pixelsPerUnit: number): Solid | null {
  const mesh = prepareCampModel(icon);
  if (!mesh) return null;
  const solid = createSolid({
    mesh,
    center: [32, 32, 0],
    view: [CAMP_VIEW, CAMP_VIEW],
    drawingSize: [64, 64],
    pixelsPerUnit,
    vertex: VERTEX,
    fragment: FRAGMENT,
  });
  solid?.set("pivot", ...(icon === "coins" ? COIN : ([32, 31, 0] as Vec3)));
  return solid;
}
