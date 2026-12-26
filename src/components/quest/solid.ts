/**
 * Draws one painted 3D object that can be tipped forwards and backwards. Plain WebGL, no libraries.
 * The prize cup and the progress bar both use it, so they always share the same angle and light.
 */

/** What a corner takes its colour from: a plain colour, the drawing seen from the front, or only its outline. */
export const PLAIN = 0;
export const DRAWING = 1;
export const OUTLINE = 2;

export type Vec3 = [number, number, number];
export interface Corner {
  /** y points down and z towards the player. */
  p: Vec3;
  n: Vec3;
  /** Multiplies the colour. */
  c: Vec3;
  paint: number;
}

export class Mesh {
  readonly data: number[] = [];
  quad(a: Corner, b: Corner, c: Corner, d: Corner) {
    for (const { p, n, c: color, paint } of [a, b, c, b, d, c]) this.data.push(...p, ...n, ...color, paint);
  }
}

const FLOATS = 10;
/** Everything is seen from a little above. */
export const REST_TILT = -14;

const VERTEX = `
attribute vec3 p; attribute vec3 n; attribute vec3 c; attribute float paint;
uniform float angle; uniform vec3 center; uniform vec2 view; uniform vec2 drawingSize;
varying vec2 uv; varying vec3 normal; varying vec3 color; varying float kind; varying vec3 place; varying vec3 sight;
vec3 turn(vec3 v) { float s = sin(angle), k = cos(angle); return vec3(v.x, v.y * k - v.z * s, v.y * s + v.z * k); }
void main() {
  uv = p.xy / drawingSize; normal = turn(n); color = c; kind = paint;
  // Where this point is on the object, and the direction the player looks through it
  place = p; sight = vec3(0.0, -sin(angle), -cos(angle));
  vec3 at = turn(p - center) * 2.0 / vec3(view, view.y);
  gl_Position = vec4(at.x, -at.y, -at.z * 0.5, 1.0);
}`;

// The drawings already have their own light. This adds the light that changes as the object turns.
const FRAGMENT = `
precision mediump float;
uniform sampler2D drawing;
varying vec2 uv; varying vec3 normal; varying vec3 color; varying float kind;
void main() {
  vec4 ink = vec4(1.0);
  if (kind > 0.5) {
    ink = texture2D(drawing, uv);
    if (kind > 1.5) ink.rgb = vec3(ink.a);
  }
  if (ink.a < 0.2) discard;
  vec3 n = normalize(normal);
  // Comes to 1 for a front facing the player at rest
  float light = 0.88 + 0.2 * sqrt(max(n.z, 0.0)) - 0.3 * max(n.y, 0.0) + 0.1 * max(-n.y, 0.0);
  gl_FragColor = vec4(min(ink.rgb * color * min(light, 1.06), vec3(ink.a)), ink.a);
}`;

export interface Solid {
  canvas: HTMLCanvasElement;
  paint: (drawing: HTMLCanvasElement) => void;
  draw: (degrees: number) => void;
  /** Sets a value of the fragment shader: one number, or three for a colour. */
  set: (name: string, ...values: [number] | Vec3) => void;
  dispose: () => void;
}

/** Null where WebGL isn't available. All sizes are in the units of the mesh. */
export function createSolid({
  mesh,
  center,
  view,
  drawingSize,
  pixelsPerUnit,
  fragment = FRAGMENT,
}: {
  mesh: Mesh;
  /** What it turns around, which ends up in the middle of the canvas. */
  center: Vec3;
  view: [width: number, height: number];
  drawingSize: [width: number, height: number];
  pixelsPerUnit: number;
  /** Replaces the painted look. */
  fragment?: string;
}): Solid | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(view[0] * pixelsPerUnit);
  canvas.height = Math.round(view[1] * pixelsPerUnit);
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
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
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
  let offset = 0;
  for (const [name, size] of [["p", 3], ["n", 3], ["c", 3], ["paint", 1]] as const) {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, FLOATS * 4, offset);
    offset += size * 4;
  }
  gl.uniform3f(gl.getUniformLocation(program, "center"), ...center);
  gl.uniform2f(gl.getUniformLocation(program, "view"), ...view);
  gl.uniform2f(gl.getUniformLocation(program, "drawingSize"), ...drawingSize);
  const angle = gl.getUniformLocation(program, "angle");

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    canvas,
    paint(drawing) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawing);
      // WebGL can only shrink square power-of-two pictures smoothly; others are drawn at their final size.
      const canShrink = drawing.width === drawing.height && Number.isInteger(Math.log2(drawing.width));
      if (canShrink) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, canShrink ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    },
    draw(degrees) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(angle, ((degrees + REST_TILT) * Math.PI) / 180);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.data.length / FLOATS);
    },
    set(name, ...values) {
      const at = gl.getUniformLocation(program, name);
      if (values.length === 3) gl.uniform3f(at, ...values);
      else gl.uniform1f(at, values[0]);
    },
    dispose() {
      canvas.remove();
      // Phones only allow a few of these at a time.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
