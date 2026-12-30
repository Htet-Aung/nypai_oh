import { lerp, random, smooth, clamp, TAU } from "@/components/player/crew/math";
import { loadPack } from "@/components/player/crew/sprites";

/*
 * Clouds that drift over the painted map. Every cloud has its own shape, on one of four heights, and more of them
 * circle the mountain. They are drawn at about half size, and only where the window is.
 */

export const WORLD = { width: 1240, height: 1670 };
const SCALE = 0.55;
/** Half as many frames as the animals. Clouds are slow. */
const FRAME_MS = 30;
/** Also drawn this far past the window, in pixels of the screen, and drawn again right away when the map moved half of that */
const SPARE = 90;
/** The pictures in sky.bin: noise for the shapes, the outline of the mountain, and where the camps are */
const NOISE = 256;
const MOUNTAIN = { width: 170, height: 150 };
const CAMPS = { width: 155, height: 209 };

const VERTEX = `
attribute vec2 a; uniform vec4 box; varying vec2 q, wp;
void main() {
  q = a;
  wp = box.xy + a * box.zw;
  vec2 p = wp / vec2(${WORLD.width}., ${WORLD.height}.);
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 q, wp;
uniform sampler2D noise, mountain, camps;
uniform float behind, peak, t, shade;
uniform vec4 box, look;
uniform vec2 seed;

// look: how wispy, how solid, how thin, how grey
float cloud(vec2 q, float fine) {
  vec2 m = q * box.zw;
  // The outline: a blob pulled out of shape, so no two are alike
  vec2 w = texture2D(noise, m * .00075 + seed + vec2(t * .0009, 0.)).rg - .5;
  vec2 w2 = texture2D(noise, m * .0023 + seed.yx + vec2(0., t * .0016)).ba - .5;
  vec2 e = q + w * vec2(1.05, .95) + w2 * .34;
  e.y *= 1. + .35 * step(0., e.y);
  float body = 1. - dot(e, e) * 1.55;
  vec2 u = m + w2 * 34.;
  float f = texture2D(noise, u * vec2(.0021, .0030) + seed * 1.7 + vec2(t * .0012, 0.)).r * .50
          + texture2D(noise, u * vec2(.0056, .0078) + seed * 2.3 - vec2(t * .0017, 0.)).g * .27;
  if (fine > .5) f += texture2D(noise, u * vec2(.0135, .0180) + seed * 3.1 + vec2(t * .0030, 0.)).b * .12 + texture2D(noise, u * .034 + seed * 4.7).a * .05;
  else f += .085;
  float d = body * mix(1.06, .76, look.x) + (f - .5) * mix(1.0, 1.6, look.x) - .16 - look.z * .62;
  // Always gone before the edge of its square
  vec2 r = q + w2 * .5;
  d -= .75 * smoothstep(.42, 1., length(r * vec2(1., .92)));
  return max(d, 0.) * smoothstep(1., .86, max(abs(q.x), abs(q.y)));
}
// Over a camp every cloud is 75% more see-through. That fades in over a wide edge, so it never shows as a line.
float overCamp() { return 1. - .75 * texture2D(camps, wp / vec2(${WORLD.width}., ${WORLD.height}.)).r; }
// The mountain hides what is behind it, and its peaks are above the clouds that drift past in front.
float hidden() {
  vec2 u = (wp - vec2(840., 0.)) / vec2(340., 300.);
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return 0.;
  return texture2D(mountain, u).r * max(behind, peak * (1. - smoothstep(105., 205., wp.y)));
}
void main() {
  float shown = (1. - hidden()) * overCamp();
  if (shade > 0.) {
    float s = (1. - exp(-cloud(q, 0.) * 2.6)) * shade * shown;
    gl_FragColor = vec4(vec3(.01, .06, .07) * s, s);
    return;
  }
  float d = cloud(q, 1.);
  if (d <= .002) discard;
  float a = (1. - exp(-d * look.y)) * shown;
  // Light from the top left
  vec2 L = vec2(-.60, -.80) / box.zw;
  float s1 = cloud(q + L * 15., 1.), s2 = cloud(q + L * 42., 0.);
  float lit = exp(-(s1 * .85 + s2 * .95)), edge = clamp((d - s1) * 1.5 + .5, 0., 1.);
  vec3 c = mix(vec3(.56, .63, .71), vec3(1., .99, .965), clamp(lit * .78 + edge * .40 - .06 - look.w, 0., 1.));
  gl_FragColor = vec4(c * a, a);
}`;

type Look = [wispy: number, solid: number, thin: number, grey: number];

interface Layer {
  count: number;
  /** Half of its width, from and to, and its height as a part of that */
  wide: [number, number];
  tall: [number, number];
  /** Pixels in a second */
  speed: number;
  /** How far away its shadow falls */
  shadow: [x: number, y: number];
  /** How much more than the ground it moves when the map is dragged */
  lift: number;
  look: Look;
  shade: number;
  gap: number;
}

/**
 * From low to high, seen from above like from an airplane: the lowest hardly move, and the closest ones rush past. Clouds
 * on one height travel together, so they never bunch up.
 */
const LAYERS: Layer[] = [
  { count: 6, wide: [330, 500], tall: [0.46, 0.6], speed: 3.5, shadow: [16, 24], lift: 0, look: [0.1, 1.9, 0, 0.08], shade: 0.2, gap: 1.05 },
  { count: 13, wide: [150, 260], tall: [0.48, 0.66], speed: 11, shadow: [36, 52], lift: 0.07, look: [0.3, 3, 0, 0.02], shade: 0.26, gap: 1.15 },
  { count: 20, wide: [55, 125], tall: [0.44, 0.74], speed: 24, shadow: [62, 88], lift: 0.17, look: [0.75, 2.6, 0, -0.04], shade: 0.15, gap: 1.3 },
  { count: 4, wide: [230, 330], tall: [0.34, 0.46], speed: 52, shadow: [105, 150], lift: 0.34, look: [0.95, 1.1, 0.06, -0.05], shade: 0.07, gap: 1.6 },
];
/** Clouds start this far left of the map, and leave as far on the right. */
const OUTSIDE = 450;
const LOOP = WORLD.width + 2 * OUTSIDE;

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  seed: [number, number];
  bob: number;
  layer: Layer;
}

/** Spread out at random, but never on top of each other */
const CLOUDS = (() => {
  let seed = 5;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return LAYERS.flatMap((layer) => {
    const own: Cloud[] = [];
    for (let i = 0; i < 9000 && own.length < layer.count; i++) {
      const w = lerp(layer.wide[0], layer.wide[1], next() ** 1.5);
      const h = w * lerp(layer.tall[0], layer.tall[1], next());
      const x = next() * LOOP;
      const y = 20 + next() * 1640;
      const isCrowded = own.some((o) => {
        const across = Math.abs(o.x - x);
        return Math.hypot(Math.min(across, LOOP - across) / (o.w + w), (o.y - y) / ((o.h + h) * 1.15)) < layer.gap * 0.62;
      });
      if (!isCrowded) own.push({ x, y, w, h, seed: [next(), next()], bob: next() * 6, layer });
    }
    return own;
  });
})();

/** Clouds around the mountain: the middle of the circle, its size, how many, their size, and their speed */
const RINGS = [
  { x: 1008, y: 136, wide: 74, deep: 15, count: 5, w: 66, h: 23, speed: 0.085 },
  { x: 1006, y: 196, wide: 150, deep: 24, count: 9, w: 84, h: 30, speed: 0.055 },
  { x: 912, y: 172, wide: 46, deep: 10, count: 3, w: 50, h: 18, speed: -0.075 },
  { x: 1104, y: 178, wide: 44, deep: 10, count: 3, w: 48, h: 18, speed: 0.09 },
];

export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
}

const readBytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

function createPainter(canvas: HTMLCanvasElement, noise: Uint8Array, mountain: Uint8Array, camps: Uint8Array) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  (
    [
      ["noise", NOISE, NOISE, gl.RGBA, noise, gl.REPEAT],
      ["mountain", MOUNTAIN.width, MOUNTAIN.height, gl.LUMINANCE, mountain, gl.CLAMP_TO_EDGE],
      ["camps", CAMPS.width, CAMPS.height, gl.LUMINANCE, camps, gl.CLAMP_TO_EDGE],
    ] as const
  ).forEach(([name, width, height, format, data, edge], i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, format, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(at(name), i);
  });
  gl.enable(gl.SCISSOR_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const [box, look, seedAt, time, shadeAt, behindAt, peakAt] = ["box", "look", "seed", "t", "shade", "behind", "peak"].map(at);
  const put = (x: number, y: number, w: number, h: number, seed: [number, number], [wispy, solid, thin, grey]: Look, { shade = 0, behind = 0, peak = 0 } = {}) => {
    gl.uniform4f(box, x, y, w, h);
    gl.uniform2f(seedAt, seed[0], seed[1]);
    gl.uniform4f(look, wispy, solid, thin, grey);
    gl.uniform1f(shadeAt, shade);
    gl.uniform1f(behindAt, behind);
    gl.uniform1f(peakAt, peak);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  /** `t` is in seconds. */
  return (t: number, view: View) => {
    const spare = SPARE / view.zoom;
    const left = Math.max(0, view.x - spare);
    const top = Math.max(0, view.y - spare);
    const width = view.width + 2 * spare;
    const height = view.height + 2 * spare;
    const isOut = (x: number, y: number, w: number, h: number) => x + w < left || x - w - 70 > left + width || y + h < top || y - h - 70 > top + height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.scissor(Math.floor(left * SCALE), Math.floor(canvas.height - (top + height) * SCALE), Math.ceil(width * SCALE), Math.ceil(height * SCALE));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(time, t);

    const ring = isOut(1006, 165, 250, 110)
      ? []
      : RINGS.flatMap((r, j) =>
          Array.from({ length: r.count }, (_, i) => {
            const way = ((i + 0.35 * random(i * 7 + j)) / r.count) * TAU + t * r.speed;
            const depth = Math.sin(way);
            const scale = (0.82 + 0.36 * random(i * 5 + j * 11)) * (1 + 0.1 * depth);
            const seed: [number, number] = [random(i + j * 3 + 0.5), random(i * 2 + j + 0.2)];
            return { x: r.x + Math.cos(way) * r.wide, y: r.y + depth * r.deep + (random(i + j * 9) - 0.5) * 16, w: r.w * scale, h: r.h * scale, seed, depth };
          })
        );
    for (const { x, y, w, h, seed, depth } of ring) if (depth < 0.3) put(x, y, w, h, seed, [0.4, 2.64, 0.06, 0.05], { behind: 1 - smooth(clamp((depth + 0.3) / 0.6)) });

    const [midX, midY] = [view.x + view.width / 2, view.y + view.height / 2];
    const seen = CLOUDS.map((cloud) => {
      const x = ((cloud.x + t * cloud.layer.speed) % LOOP) - OUTSIDE;
      const y = cloud.y + 6 * Math.sin(t * 0.05 + cloud.bob);
      const lift = cloud.layer.lift * Math.min(1, view.zoom);
      return { ...cloud, x: x + (x - midX) * lift, y: y + (y - midY) * lift };
    }).filter(({ x, y, w, h }) => !isOut(x, y, w, h));
    for (const { x, y, w, h, seed, layer } of seen) put(x + layer.shadow[0], y + layer.shadow[1], w, h, seed, layer.look, { shade: layer.shade, peak: 1 });
    for (const { x, y, w, h, seed, layer } of seen) put(x, y, w, h, seed, layer.look, { peak: 1 });

    for (const { x, y, w, h, seed, depth } of ring) {
      if (depth < 0.3) continue;
      put(x + 5, y + 11, w, h, seed, [0.4, 3, 0, 0.05], { shade: 0.2 });
      put(x, y, w, h, seed, [0.4, 3.14, 0.025, 0.02]);
    }
  };
}

/** Whether the window is about to show a part of the map without clouds */
function hasOutrun(from: View, to: View): boolean {
  const moved = Math.max(from.x - to.x, from.y - to.y, to.x + to.width - from.x - from.width, to.y + to.height - from.y - from.height);
  return moved * from.zoom > SPARE / 2;
}

type SkyWatcher = (sky: HTMLCanvasElement) => void;
const watchers = new Set<SkyWatcher>();
/** Calls `watch` whenever the clouds were just drawn, which is the only moment their canvas can be copied. */
export function watchSky(watch: SkyWatcher): () => void {
  watchers.add(watch);
  return () => {
    watchers.delete(watch);
  };
}

/** Lets clouds drift over the map. `getView` tells which part of it is in the window. Returns a function that ends it. */
export function startSky(host: HTMLElement, getView: () => View | null): () => void {
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(WORLD.width * SCALE);
  canvas.height = Math.round(WORLD.height * SCALE);
  let frame = 0;
  let isOver = false;
  let lastView: View | null = null;
  /** The map stays in view for a while when a camp opens, and its clouds drift on. */
  const isHeld = () => document.documentElement.dataset.dqFlight !== undefined && canvas.isConnected;
  const clear = () => {
    window.cancelAnimationFrame(frame);
    canvas.remove();
    canvas.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();
  };
  void loadPack("sky")
    .then(async ({ noise, mount, camps }) => {
      const [a, b, c] = await Promise.all([readBytes(noise[0]), readBytes(mount[0]), readBytes(camps[0])]);
      if (isOver) return;
      const paint = createPainter(canvas, a, b, c);
      if (!paint) return;
      host.append(canvas);
      // Without its drawing the canvas would turn into a white box.
      canvas.addEventListener("webglcontextlost", () => canvas.remove());
      let last = -Infinity;
      let shown = "";
      const step = (now: number) => {
        if (isOver && !isHeld()) {
          clear();
          return;
        }
        frame = window.requestAnimationFrame(step);
        if (host.closest(".dq-view-off")) return;
        const view = (isOver ? null : getView()) ?? lastView;
        if (!view || (now - last < FRAME_MS && lastView && !hasOutrun(lastView, view))) return;
        lastView = view;
        const key = isCalm ? Object.values(view).join() : "";
        if (isCalm && key === shown) return;
        shown = key;
        last = now;
        paint(isCalm ? 40 : now / 1000 + 40, view);
        canvas.dataset.live = "";
        watchers.forEach((watch) => watch(canvas));
      };
      frame = window.requestAnimationFrame(step);
    })
    // The map is fine without clouds.
    .catch(() => undefined);
  return () => {
    isOver = true;
    if (!isHeld()) clear();
  };
}

