import { H, W } from "@/components/player/entrances/kit";
import { SPARE } from "@/components/player/entrances/rocket";

/*
 * The rocket's smoke and fire. It is far too much to work out on a phone, so it was painted ahead of time and is played
 * as a film. Films can't be see-through everywhere, so each frame holds two pictures: the colours on the left, and at
 * half the size on the right how solid they are.
 */
const FILE = "/camps/rocket-smoke.mp4";
/** The moment of the scene at which the film starts, in seconds */
const FROM = 0.2;
const SIZE = { width: 800, height: 1728 };

const VERTEX = "attribute vec2 p; varying vec2 at; void main() { at = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
const FRAGMENT = `
precision mediump float;
uniform sampler2D film; varying vec2 at;
void main() {
  vec2 from = vec2(at.x, 1.0 - at.y);
  // Half a pixel away from the seam between the two pictures
  float solid = texture2D(film, vec2(2.0 / 3.0 + clamp(from.x, 0.003, 0.997) / 3.0, min(from.y, 0.997) * 0.5)).r;
  solid = smoothstep(0.02, 0.97, solid);
  vec3 color = texture2D(film, vec2(clamp(from.x, 0.001, 0.998) * 2.0 / 3.0, from.y)).rgb;
  gl_FragColor = vec4(min(color, vec3(solid)), solid);
}`;

export interface Film {
  canvas: HTMLCanvasElement;
  /** Allows it to play, which works best during a tap. */
  unlock: () => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  /** Shows the newest frame, and returns its moment in the scene. Null once the film is over. */
  show: () => number | null;
  /** It never got going, for example to save the battery. */
  isBroken: () => boolean;
  /** The phone took its drawing away. */
  isLost: () => boolean;
  place: (unit: number, left: number, top: number, x: number, y: number) => void;
  rewind: () => void;
}

let film: Film | null = null;
let isLoading = false;

function createFilm(video: HTMLVideoElement): Film | null {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE.width;
  canvas.height = SIZE.height;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }

  let isPlaying = false;
  let isBroken = false;
  let shown = -1;
  /** The moment of the frame on screen, where the browser can tell */
  let exact: number | null = null;
  const follow = () =>
    video.requestVideoFrameCallback?.((_, frame) => {
      exact = frame.mediaTime;
      follow();
    });
  follow();
  const clear = () => {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  return {
    canvas,
    unlock() {
      isPlaying = false;
      isBroken = false;
      video.play().then(
        () => {
          if (!isPlaying) video.pause();
        },
        () => (isBroken = true)
      );
    },
    play() {
      isPlaying = true;
      video.currentTime = 0;
      exact = null;
      video.play().catch(() => (isBroken = true));
    },
    pause() {
      isPlaying = false;
      video.pause();
    },
    resume() {
      isPlaying = true;
      video.play().catch(() => (isBroken = true));
    },
    show() {
      if (video.ended) {
        clear();
        return null;
      }
      const now = exact ?? video.currentTime;
      if (now !== shown && video.readyState >= 2) {
        shown = now;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return FROM + now;
    },
    isBroken: () => isBroken || gl.isContextLost(),
    isLost: () => gl.isContextLost(),
    place(unit, left, top, x, y) {
      Object.assign(canvas.style, { width: `${(W + 2 * SPARE) * unit}px`, height: `${(H + 2 * SPARE) * unit}px` });
      canvas.style.transform = `translate3d(${left + (x - SPARE) * unit}px, ${top + (y - SPARE) * unit}px, 0)`;
    },
    rewind() {
      isPlaying = false;
      video.pause();
      video.currentTime = 0;
      shown = -1;
      clear();
    },
  };
}

/** Gets the film ready ahead of time, so it starts without a wait. */
export async function prepareFilm() {
  if (film || isLoading) return;
  isLoading = true;
  try {
    const answer = await fetch(FILE);
    if (!answer.ok) return;
    const video = document.createElement("video");
    Object.assign(video, { muted: true, playsInline: true, preload: "auto", src: URL.createObjectURL(await answer.blob()) });
    video.setAttribute("playsinline", "");
    video.addEventListener("loadeddata", () => (film ??= createFilm(video)), { once: true });
    video.load();
  } catch {
    // The next tap tries again.
  } finally {
    isLoading = false;
  }
}

/** Null while it isn't ready */
export function getFilm(): Film | null {
  if (film?.isLost()) film = null;
  return film;
}
