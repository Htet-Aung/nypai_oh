/*
 * Finds the colours of the page on screen, for the pixels it breaks into. A browser won't hand out a picture of a page, so this goes over its parts and
 * paints them again, very small. Only colours and rough shapes matter at that size.
 */

type Pen = CanvasRenderingContext2D;
interface Ink { fill: string; stroke: string; width: number; color: string }

const COLOR = /(?:rgba?|hsla?|oklch|oklab|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi;
const paths = new Map<string, Path2D>();
const pictures = new Map<string, HTMLCanvasElement>();
const gradients = new Map<string, [color: string, alpha: number]>();

const getNumber = (el: Element, name: string) => parseFloat(el.getAttribute(name) ?? "") || 0;

/** The parts of a CSS list, without splitting inside brackets */
function split(list: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const letter of list) {
    if (letter === "(") depth++;
    if (letter === ")") depth--;
    if (letter === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += letter;
  }
  return parts;
}

/** A CSS gradient, close enough for a few pixels */
function getGradient(g: Pen, css: string, r: DOMRect): CanvasGradient | null {
  const stops = split(css.slice(css.indexOf("(") + 1, css.lastIndexOf(")"))).flatMap((part) => {
    const color = part.match(COLOR)?.[0];
    return color ? [{ color, at: part.replace(color, "").match(/(-?[\d.]+)(%|px)/) }] : [];
  });
  if (stops.length < 2) return null;
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  let gradient: CanvasGradient;
  let length = r.height;
  if (css.includes("radial")) {
    const at = css.match(/at (-?[\d.]+)% (-?[\d.]+)%/);
    length = Math.min(r.width, r.height, 300) / 2;
    const [cx, cy] = at ? [r.x + (r.width * +at[1]) / 100, r.y + (r.height * +at[2]) / 100] : [x, y];
    gradient = g.createRadialGradient(cx, cy, 0, cx, cy, length);
  } else {
    const turn = ((parseFloat(css.match(/\((-?[\d.]+)deg/)?.[1] ?? "180") - 90) * Math.PI) / 180;
    const [dx, dy] = [(Math.cos(turn) * r.width) / 2, (Math.sin(turn) * r.height) / 2];
    length = 2 * Math.hypot(dx, dy);
    gradient = g.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
  }
  stops.forEach(({ color, at }, i) => {
    const spot = at ? +at[1] / (at[2] === "%" ? 100 : length || 1) : i / (stops.length - 1);
    gradient.addColorStop(Math.min(1, Math.max(0, spot)), color);
  });
  return gradient;
}

/** A colour and how solid it is. A gradient of a drawing turns into the average of its stops. */
function getPaint(value: string, color: string): [color: string, alpha: number] | null {
  if (value === "none" || value === "transparent") return null;
  if (value === "currentColor") return [color, 1];
  const id = value.match(/url\(["']?#([^"')]+)/)?.[1];
  if (!id) return [value, 1];
  let paint = gradients.get(id);
  if (!paint) {
    const stops = [...(document.getElementById(id)?.querySelectorAll("stop") ?? [])];
    if (stops.length === 0) return null;
    const alphas = stops.map((stop) => (stop.hasAttribute("stop-opacity") ? getNumber(stop, "stop-opacity") : 1));
    const isFading = alphas.some((alpha) => alpha < 1);
    const main = stops[isFading ? alphas.indexOf(Math.max(...alphas)) : Math.floor(stops.length / 2)];
    paint = [main.getAttribute("stop-color") ?? "black", alphas.reduce((sum, alpha) => sum + alpha, 0) / stops.length];
    gradients.set(id, paint);
  }
  return paint;
}

function trace(el: Element): Path2D | null {
  const n = (name: string) => getNumber(el, name);
  if (el.tagName === "path") {
    const d = el.getAttribute("d") ?? "";
    let path = paths.get(d);
    if (!path) paths.set(d, (path = new Path2D(d)));
    return path;
  }
  const path = new Path2D();
  if (el.tagName === "circle") path.arc(n("cx"), n("cy"), n("r"), 0, 7);
  else if (el.tagName === "ellipse") path.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, 7);
  else if (el.tagName === "rect") path.rect(n("x"), n("y"), n("width"), n("height"));
  else if (el.tagName === "line") {
    path.moveTo(n("x1"), n("y1"));
    path.lineTo(n("x2"), n("y2"));
  } else return null;
  return path;
}

/** Fits a drawing into a box, like the browser does. */
function fitBox(g: Pen, el: Element, x: number, y: number, width: number, height: number) {
  const box = el.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
  g.translate(x, y);
  if (!box) {
    const own = getNumber(el, "width");
    if (own) g.scale(width / own, width / own);
    return;
  }
  const scale = Math.min(width / box[2], height / box[3]);
  g.translate((width - box[2] * scale) / 2, (height - box[3] * scale) / 2);
  g.scale(scale, scale);
  g.translate(-box[0], -box[1]);
}

/** A small copy of a picture, because shrinking the big one takes a phone too long */
function getSmall(el: SVGImageElement): HTMLCanvasElement {
  const href = el.getAttribute("href") ?? "";
  let small = pictures.get(href);
  if (!small) {
    small = Object.assign(document.createElement("canvas"), { width: 48, height: 48 });
    small.getContext("2d", { willReadFrequently: true })!.drawImage(el, 0, 0, 48, 48);
    // One that is still loading gets another chance.
    if (small.getContext("2d")!.getImageData(0, 0, 48, 48).data.some((value) => value > 0)) pictures.set(href, small);
  }
  return small;
}

/** Whether any of a box lands on the canvas */
function isInside(g: Pen, x: number, y: number, width: number, height: number) {
  const { a, b, c, d, e, f } = g.getTransform();
  const [midX, midY] = [x + width / 2, y + height / 2];
  const reach = ((Math.abs(a) + Math.abs(b) + Math.abs(c) + Math.abs(d)) * Math.max(width, height)) / 2;
  const [atX, atY] = [a * midX + c * midY + e, b * midX + d * midY + f];
  return atX > -reach && atY > -reach && atX < g.canvas.width + reach && atY < g.canvas.height + reach;
}

/** A small copy of a symbol, such as a tree. There are hundreds of them. */
function getStamp(symbol: Element, shape: number, ink: Ink): HTMLCanvasElement {
  let stamp = pictures.get(symbol.id);
  if (!stamp) {
    stamp = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(STAMP * shape)), height: STAMP });
    const pen = stamp.getContext("2d", { willReadFrequently: true })!;
    fitBox(pen, symbol, 0, 0, stamp.width, STAMP);
    for (const child of symbol.children) paintShape(pen, child, ink);
    pictures.set(symbol.id, stamp);
  }
  return stamp;
}

/** Paints a part of a drawing, and everything in it. */
function paintShape(g: Pen, el: Element, from: Ink) {
  if (["defs", "symbol", "clipPath", "mask", "text", "title"].includes(el.tagName)) return;
  const ink = {
    ...from,
    fill: el.getAttribute("fill") ?? from.fill,
    stroke: el.getAttribute("stroke") ?? from.stroke,
    width: el.hasAttribute("stroke-width") ? getNumber(el, "stroke-width") : from.width,
  };
  g.save();
  if (el.hasAttribute("opacity")) g.globalAlpha *= getNumber(el, "opacity");
  if (el.hasAttribute("class")) g.globalAlpha *= +getComputedStyle(el).opacity;
  const moves = el.tagName !== "svg" && el.hasAttribute("transform") ? (el as SVGGraphicsElement).transform.baseVal : [];
  for (let i = 0; i < moves.length; i++) {
    const { a, b, c, d, e, f } = moves[i].matrix;
    g.transform(a, b, c, d, e, f);
  }
  if (g.globalAlpha > 0.02) {
    if (el.tagName === "use") {
      const target = document.getElementById((el.getAttribute("href") ?? "").slice(1));
      const isSeen = !el.hasAttribute("width") || isInside(g, getNumber(el, "x"), getNumber(el, "y"), getNumber(el, "width"), getNumber(el, "height"));
      if (target?.tagName === "symbol" && isSeen) {
        const [width, height] = [getNumber(el, "width"), getNumber(el, "height")];
        g.drawImage(getStamp(target, width / height, ink), getNumber(el, "x"), getNumber(el, "y"), width, height);
      } else if (target && isSeen) paintShape(g, target, ink);
    } else if (el.tagName === "image") {
      g.drawImage(getSmall(el as SVGImageElement), getNumber(el, "x"), getNumber(el, "y"), getNumber(el, "width"), getNumber(el, "height"));
    } else {
      const path = trace(el);
      const alpha = g.globalAlpha;
      const fill = path && getPaint(ink.fill, ink.color);
      if (path && fill) {
        g.globalAlpha = alpha * fill[1] * (el.hasAttribute("fill-opacity") ? getNumber(el, "fill-opacity") : 1);
        g.fillStyle = fill[0];
        g.fill(path);
      }
      const stroke = path && getPaint(ink.stroke, ink.color);
      if (path && stroke) {
        g.globalAlpha = alpha * stroke[1] * (el.hasAttribute("stroke-opacity") ? getNumber(el, "stroke-opacity") : 1);
        g.strokeStyle = stroke[0];
        g.lineWidth = ink.width;
        g.stroke(path);
      }
      g.globalAlpha = alpha;
      if (!path) for (const child of el.children) paintShape(g, child, ink);
    }
  }
  g.restore();
}

/** Paints a part of the page, and everything in it. */
function paintPart(g: Pen, el: Element, skip: Element, isMirrored = false) {
  // The progress bar is in 3D, which can't be read, so its flat stand-in gets painted. Only one side of the card at the top can be seen.
  if (el === skip || el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.matches(".dq-flip-inner:not(.dq-flip-turned) > .dq-flip-back, .dq-flip-turned > .dq-flip-front")) return;
  const css = getComputedStyle(el);
  if (css.display === "none" || (css.visibility === "hidden" && !el.closest("[data-stand-in]")) || +css.opacity < 0.02) return;
  const r = el.getBoundingClientRect();
  const isSeen = r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  const isClipping = css.overflowX !== "visible";
  if (parseFloat(css.scale) < 0 || (css.transform.startsWith("matrix(-") && css.transform.includes(", 0, 0, "))) isMirrored = !isMirrored;
  if (!isSeen && (isClipping || el instanceof SVGSVGElement)) return;
  g.save();
  g.globalAlpha *= +css.opacity;
  g.lineCap = g.lineJoin = "round";
  if (el instanceof SVGSVGElement) {
    if (isClipping) {
      g.beginPath();
      g.rect(r.x, r.y, r.width, r.height);
      g.clip();
    }
    if (isMirrored) {
      g.translate(2 * r.x + r.width, 0);
      g.scale(-1, 1);
    }
    fitBox(g, el, r.x, r.y, r.width, r.height);
    paintShape(g, el, { fill: "black", stroke: "none", width: 1, color: css.color });
  } else {
    const cut = css.clipPath.match(/^inset\(0px ([\d.]+)%/);
    if (cut) {
      g.beginPath();
      g.rect(r.x, r.y, r.width * (1 - +cut[1] / 100), r.height);
      g.clip();
    }
    const box = new Path2D();
    box.roundRect(r.x, r.y, r.width, r.height, Math.min(r.width / 2, r.height / 2, css.borderTopLeftRadius.endsWith("%") ? r.width : parseFloat(css.borderTopLeftRadius) || 0));
    if (isSeen) {
      g.fillStyle = css.backgroundColor;
      g.fill(box);
      if (css.backgroundImage !== "none" && css.webkitBackgroundClip !== "text") {
        for (const layer of split(css.backgroundImage).reverse()) {
          const gradient = getGradient(g, layer, r);
          if (!gradient) continue;
          g.fillStyle = gradient;
          g.fill(box);
        }
      }
      if (el instanceof HTMLCanvasElement || el instanceof HTMLImageElement) g.drawImage(el, r.x, r.y, r.width, r.height);
    }
    if (isClipping) g.clip(box);
    // Words turn into a stripe of their colour.
    for (const node of isSeen ? el.childNodes : []) {
      if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        g.save();
        g.globalAlpha *= 0.42;
        g.fillStyle = css.color;
        g.fillRect(line.x, line.y + line.height * 0.3, line.width, line.height * 0.42);
        g.restore();
      }
    }
    const children = [...el.children];
    if (children.length > 1) {
      const depth = new Map(children.map((child) => [child, parseInt(getComputedStyle(child).zIndex) || 0]));
      children.sort((a, b) => depth.get(a)! - depth.get(b)!);
    }
    for (const child of children) paintPart(g, child, skip, isMirrored);
  }
  g.restore();
}

/** The colours of `cols` by `rows` pixels of a page, row by row. They are `size` big on screen. Null if it doesn't work out. */
export function takePixels(page: Element, skip: Element, grid: { cols: number; rows: number; size: number; left: number; top: number }): string[] | null {
  try {
    // Twice as fine at first, so each one gets the average of what is there.
    const [fine, coarse] = [2, 1].map((detail) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: grid.cols * detail, height: grid.rows * detail });
      return canvas.getContext("2d", { willReadFrequently: true })!;
    });
    const scale = 2 / grid.size;
    fine.fillStyle = "#091028";
    fine.fillRect(0, 0, fine.canvas.width, fine.canvas.height);
    fine.setTransform(scale, 0, 0, scale, -grid.left * scale, -grid.top * scale);
    paintPart(fine, page, skip);
    coarse.drawImage(fine.canvas, 0, 0, grid.cols, grid.rows);
    const { data } = coarse.getImageData(0, 0, grid.cols, grid.rows);
    const colors: string[] = [];
    for (let i = 0; i < data.length; i += 4) colors.push(`rgb(${data[i]} ${data[i + 1]} ${data[i + 2]})`);
    return colors;
  } catch {
    return null;
  }
}

/** The height of the copy of a symbol */
const STAMP = 24;
const PREPARE_EVERY_MS = 60;

/** Paints the drawings of the page ahead of time, because the first time takes the longest. One by one, so nothing stutters. */
export function preparePixels() {
  const pen = Object.assign(document.createElement("canvas"), { width: 60, height: 60 }).getContext("2d", { willReadFrequently: true });
  if (!pen) return;
  document.querySelectorAll<SVGSVGElement>(".dq-stage svg").forEach((svg, i) => {
    window.setTimeout(() => {
      if (!svg.isConnected) return;
      pen.save();
      try {
        const { width, height } = svg.getBoundingClientRect();
        const scale = 60 / Math.max(width, height, 1);
        pen.scale(scale, scale);
        fitBox(pen, svg, 0, 0, width, height);
        paintShape(pen, svg, { fill: "black", stroke: "none", width: 1, color: "white" });
        pen.getImageData(0, 0, 1, 1);
      } catch {
        // A picture that isn't loaded yet gets its turn when it is needed.
      }
      pen.restore();
    }, i * PREPARE_EVERY_MS);
  });
}
