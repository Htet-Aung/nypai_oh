/*
 * Paper that burns away from one spot. Where it is gone you see through it. Its edge glows, turns black and brown, and
 * has small flames. All of that is worked out by the graphics chip, a frame at a time.
 */

const VERTEX = "attribute vec2 p; varying vec2 at; void main() { at = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
const FRAGMENT = `
precision highp float;
uniform sampler2D paper, noise;
uniform vec2 size, spot;
uniform float reach, time;
varying vec2 at;
float grain(vec2 q) { return texture2D(noise, q).r; }
/** How far this is from the edge of the hole. Below zero it has burned away. */
float edge(vec2 q) {
  vec2 d = q - spot;
  float rough = grain(q * 0.0021 + 0.13) * 0.62 + grain(q * 0.0085 + 0.4) * 0.28 + grain(q * 0.031) * 0.1;
  return length(d * vec2(1.12, 0.92)) + (rough - 0.5) * (70.0 + 0.42 * reach) - reach;
}
/** The same without the small bumps, for the flames */
float smoothEdge(vec2 q) {
  vec2 d = q - spot;
  float rough = grain(q * 0.0021 + 0.13) * 0.62 + grain(q * 0.0085 + 0.4) * 0.28 + 0.05;
  return length(d * vec2(1.12, 0.92)) + (rough - 0.5) * (70.0 + 0.42 * reach) - reach;
}
void main() {
  vec2 q = at * size;
  float e = edge(q);
  float flicker = grain(q * 0.012 + vec2(time * 0.21, -time * 0.34));
  vec3 color = texture2D(paper, at).rgb;
  // Brown first, then black, with the light of the fire on the paper around it
  color *= mix(vec3(1.0), vec3(0.42, 0.24, 0.12), smoothstep(58.0 + 30.0 * flicker, 12.0, e));
  color = mix(color, vec3(0.045, 0.03, 0.028) + 0.05 * grain(q * 0.06), smoothstep(20.0 + 9.0 * flicker, 7.0, e));
  color += vec3(1.0, 0.42, 0.1) * 0.2 * smoothstep(110.0, 16.0, e) * (0.6 + 0.6 * flicker);
  float ember = smoothstep(9.0, 1.0, e) * (0.45 + 0.9 * smoothstep(0.35, 0.65, flicker));
  color += vec3(1.5, 0.5, 0.08) * ember;
  float solid = smoothstep(-0.8, 0.8, e);
  color *= solid;
  // Flames climb up from the edge below them.
  float flame = 0.0;
  if (e < 60.0 && e > -190.0) {
    float sway = (grain(vec2(q.x * 0.0045, q.y * 0.0035 + time * 0.42)) - 0.5) * 46.0;
    // Tall in some places and low in others, which changes all the time
    float tall = 26.0 + 78.0 * smoothstep(0.3, 0.75, grain(vec2(q.x * 0.0075 + time * 0.05, time * 0.23)));
    // Every pixel looks at slightly different heights, so there are no steps in the flames.
    float shift = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5);
    for (int i = 0; i < 20; i++) {
      float up = (float(i) + shift) / 20.0;
      float near = smoothEdge(q + vec2(sway * up, up * tall));
      flame = max(flame, smoothstep(20.0 - 8.0 * up, 0.0, abs(near - 1.0)) * (1.0 - up));
    }
    float licks = grain(vec2(q.x * 0.0062, q.y * 0.0034 + time * 0.62)) * 0.7 + grain(vec2(q.x * 0.013, q.y * 0.0075 + time * 0.95)) * 0.3;
    flame = smoothstep(0.2, 1.02, flame * (0.55 + 0.9 * licks));
  }
  vec3 fire = mix(vec3(0.95, 0.2, 0.02), vec3(1.0, 0.55, 0.1), smoothstep(0.1, 0.55, flame));
  fire = mix(fire, vec3(1.0, 0.9, 0.55), smoothstep(0.6, 1.0, flame)) * flame;
  float alpha = max(solid, flame * 0.92);
  gl_FragColor = vec4(min(color * (1.0 - 0.75 * flame) + fire, vec3(alpha)), alpha);
}`;

const NOISE = 256;

/** Soft random spots that go on past their edges */
function makeNoise(): Uint8Array {
  const sum = new Float32Array(NOISE * NOISE);
  let weight = 0.5;
  for (let cells = 8; cells <= 128; cells *= 2, weight /= 2) {
    const dots = Array.from({ length: cells * cells }, Math.random);
    // The same for every row: the two dots around each pixel, and how much of the second one it takes
    const steps = Array.from({ length: NOISE }, (_, i) => {
      const at = (i / NOISE) * cells;
      const k = at - Math.floor(at);
      return { from: Math.floor(at), to: (Math.floor(at) + 1) % cells, part: k * k * (3 - 2 * k) };
    });
    for (let y = 0; y < NOISE; y++) {
      const down = steps[y];
      const [top, bottom] = [down.from * cells, down.to * cells];
      for (let x = 0; x < NOISE; x++) {
        const { from, to, part } = steps[x];
        const above = dots[top + from] * (1 - part) + dots[top + to] * part;
        const below = dots[bottom + from] * (1 - part) + dots[bottom + to] * part;
        sum[y * NOISE + x] += weight * (above * (1 - down.part) + below * down.part);
      }
    }
  }
  return Uint8Array.from(sum, (value) => Math.max(0, Math.min(255, (((value / 0.97 - 0.5) * 1.7 + 0.5) * 255) | 0)));
}

export interface Fire {
  /** The paper before it burns, and how big it is in units of the scene */
  setPaper: (paper: HTMLCanvasElement, width: number, height: number) => void;
  /** Draws it with a hole around `spot`, and returns the picture. */
  burn: (spot: { x: number; y: number }, reach: number, seconds: number) => HTMLCanvasElement;
  isLost: () => boolean;
}

let fire: Fire | null = null;

/** Building the program takes the graphics chip a moment. It does that by itself, as long as nobody asks how it went. */
let started: { gl: WebGLRenderingContext; program: WebGLProgram; canvas: HTMLCanvasElement } | null = null;
const BUILDS_MS = 700;

/** Gets it ready ahead of time without holding up the page. */
export async function prepareFire() {
  if (fire) return;
  started ??= startFire();
  await new Promise((done) => window.setTimeout(done, BUILDS_MS));
  getFire();
}

/** Null if this phone can't do it */
export function getFire(): Fire | null {
  if (fire?.isLost()) fire = started = null;
  fire ??= createFire();
  return fire;
}

function startFire(): typeof started {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return { gl, program, canvas };
}

function createFire(): Fire | null {
  started ??= startFire();
  if (!started) return null;
  const { gl, program, canvas } = started;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  const find = (name: string) => gl.getUniformLocation(program, name);
  const addTexture = (unit: number, wrap: number) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  };
  addTexture(1, gl.REPEAT);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, NOISE, NOISE, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, makeNoise());
  addTexture(0, gl.CLAMP_TO_EDGE);
  gl.uniform1i(find("noise"), 1);
  gl.uniform1i(find("paper"), 0);
  const [size, spotAt, reachAt, timeAt] = ["size", "spot", "reach", "time"].map(find);
  return {
    setPaper(paper, width, height) {
      canvas.width = paper.width;
      canvas.height = paper.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, paper);
      gl.uniform2f(size, width, height);
    },
    burn(spot, reach, seconds) {
      gl.uniform2f(spotAt, spot.x, spot.y);
      gl.uniform1f(reachAt, reach);
      gl.uniform1f(timeAt, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    isLost: () => gl.isContextLost(),
  };
}
