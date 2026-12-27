import { keepBackdrop } from "@/components/player/entrances/backdrop";
import { BIT, cloud } from "@/components/player/entrances/cloud";
import { coins } from "@/components/player/entrances/coins";
import { compass, getPaper } from "@/components/player/entrances/compass";
import { getFilm, prepareFilm, type Film } from "@/components/player/entrances/film";
import { H, HOME, MODEL_BOX, preparePuffs, view, W, type Cast, type Draw } from "@/components/player/entrances/kit";
import { preparePixels, takePixels } from "@/components/player/entrances/pixels";
import { robot } from "@/components/player/entrances/robot";
import { rumbleAtTap, rumbleBetween } from "@/components/player/entrances/rumble";
import { getShake, rocket, TREMBLE } from "@/components/player/entrances/rocket";
import { shield } from "@/components/player/entrances/shield";
import { getRestingMiddle, setEntrance } from "@/components/quest/camp-flight";
import { CAMP_VIEW, createCampModel, passOnCampModel } from "@/components/quest/camp-model";
import { stopVibrating } from "@/components/quest/vibrate";
import type { ClayIconName } from "@/components/quest/ClayIcons";

/*
 * The big entrances of the camps. The question opens right at the tap, but out of sight: the map stays in view (see
 * backdrop.ts) while the first picture of the entrance fades in over it and the icon flies to its place. Those run by
 * themselves, so they stay smooth while the phone is busy with the page. Everything else starts once the question is
 * there. It only comes into view when the entrance opens up onto it.
 */

interface Scene {
  draw: Draw;
  /** Where it stands still while the question opens, and where it is over. In seconds. */
  from: number;
  secs: number;
  /** Goes no further than this without the question. */
  opens: number;
  /** Plays along with the film of the smoke. */
  hasFilm?: boolean;
  /** The map can be seen until this moment. The others cover it right away. */
  leavesMap?: number;
  /** Tears the map apart into pixels, which need its colours. */
  hasPixels?: boolean;
}

const SCENES: Partial<Record<ClayIconName, Scene>> = {
  cloud: { draw: cloud, from: 0.35, secs: 3.25, opens: 1.72, hasPixels: true, leavesMap: 1.76 },
  shield: { draw: shield, from: 0.12, secs: 3.35, opens: 1.86 },
  robot: { draw: robot, from: 0.4, secs: 3.35, opens: 2.3 },
  coins: { draw: coins, from: 0.06, secs: 3.55, opens: 2.55 },
  compass: { draw: compass, from: 0.15, secs: 5.35, opens: 3.4 },
  rocket: { draw: rocket, from: 0, secs: 5.4, opens: 2.6, hasFilm: true, leavesMap: 2.55 },
};

/** Sharp enough for the biggest size of the icon, on a screen with this many pixels to a point */
const getModelPixels = () => (MODEL_BOX / CAMP_VIEW) * Math.min(2.25, window.devicePixelRatio || 1);
const FADE_MS = 140;
/** How far it moves in on the camp */
const ZOOM = 1.9;
const LIFT_MS = 420;
/** Starts by then, even if the question isn't there yet. */
const START_LATEST_MS = 1100;
/** A film that has not moved by now never will. */
const FILM_LATEST_MS = 1500;
/** Without a film by then, the question just opens. */
const LOAD_LATEST_MS = 2500;
const LOAD_CHECK_MS = 100;
const TREMBLE_MS = 3500;
const TREMBLE_STEP_MS = 34;
/** Over well before the rocket can start */
const GLIDE_MS = 280;
const DARK_AFTER_MS = 260;
/** A slow frame doesn't skip a part of the scene. */
const LONGEST_FRAME_MS = 50;
const MELT_MS = 160;
const SKIP_MS = 240;
const SETTLED_MS = 700;
/** Canvas pixels to a pixel of the screen. Goes down a step whenever a few frames in a row are too slow. */
const RATIOS = [2.5, 1.8, 1.3];
const TRIAL = { frames: 8, ms: 21 };

/** Plays the entrance of a camp. False if it has none, or can't be drawn here, so the simple one can play. */
export function playEntrance(original: HTMLElement, icon: ClayIconName): boolean {
  const scene = SCENES[icon];
  let [width, height] = [window.innerWidth, window.innerHeight];
  // They are made for an upright screen.
  if (!scene || width > height * 0.85) return false;
  const model = createCampModel(icon, getModelPixels());
  if (!model) return false;
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d")!;
  const layer = document.createElement("div");
  layer.className = "dq-flight dq-entrance";
  layer.setAttribute("aria-hidden", "true");
  canvas.className = "dq-entrance-scene";
  layer.append(canvas, model.canvas);
  Object.assign(model.canvas.style, { width: `${MODEL_BOX}px`, height: `${MODEL_BOX}px`, transformOrigin: "0 0" });
  let film: Film | null = null;
  /** False while the film is still loading */
  const loadFilm = () => {
    if (!scene.hasFilm || film) return true;
    film = getFilm();
    if (!film) {
      void prepareFilm();
      return false;
    }
    canvas.after(film.canvas);
    film.rewind();
    film.unlock();
    return true;
  };
  loadFilm();

  let [unit, left, top] = [1, 0, 0];
  let ratio = 0;
  const toStage = (x: number, y: number, size: number): [x: number, y: number, size: number] => [(x - left) / unit, (y - top) / unit, size / unit];
  const rect = original.getBoundingClientRect();
  const cast: Cast = { model };
  /** Fits the scene to the screen, which changes when the address bar of a phone comes or goes. */
  const fit = () => {
    if (layer.isConnected) [width, height] = [layer.clientWidth, layer.clientHeight];
    unit = Math.max(width / W, height / H);
    [left, top] = [(width - W * unit) / 2, (height - H * unit) / 2];
    view.toStage = new DOMMatrix().translate(left, top).scale(unit).inverse();
    view.ratio = Math.min(RATIOS[ratio], window.devicePixelRatio || 1);
    canvas.width = Math.round(width * view.ratio);
    canvas.height = Math.round(height * view.ratio);
  };
  let isResized = false;
  const onResize = () => (isResized = true);
  window.addEventListener("resize", onResize);
  const root = document.querySelector(".dq") ?? document.body;
  let backdrop: ReturnType<typeof keepBackdrop> = null;
  let stage: HTMLElement | null = null;
  let place: HTMLElement | null = null;
  let isReady = false;
  let isSkipped = false;
  let isOver = false;
  let isStarted = false;
  let frame = 0;
  let frames = 0;
  let slow = 0;
  let last = performance.now();
  let t = scene.from;
  let clock = 0;

  /** Moves the page that can be seen under the drawing: the map at first, and then the question. */
  const movePage = (to: DOMMatrix | null) => {
    const current = backdrop?.page ?? document.querySelector<HTMLElement>(".dq-stage");
    if (stage && (stage !== current || !to)) {
      const page = stage;
      for (const name of ["transform", "transform-origin", "animation"]) page.style.removeProperty(name);
      // Letting go of its layer repaints the whole page, so that waits until everything stands still.
      window.setTimeout(() => page.style.removeProperty("will-change"), SETTLED_MS);
      stage = null;
    }
    if (!current || !to) return;
    if (!stage) {
      stage = current;
      const { x, y } = getRestingMiddle(stage);
      // Measured from the corner of the screen
      Object.assign(stage.style, { transformOrigin: `${stage.offsetWidth / 2 - x}px ${stage.offsetHeight / 2 - y}px`, animation: "none", willChange: "transform" });
    }
    stage.style.transform = `matrix(${[to.a, to.b, to.c, to.d, to.e, to.f].map((v) => v.toFixed(5)).join()})`;
  };

  /** Looked up in every frame, because the page can still move while it opens. */
  const findHome = (icon: HTMLElement) => {
    const { x, y } = getRestingMiddle(icon);
    const [homeX, homeY, size] = toStage(x, y, icon.offsetWidth);
    Object.assign(HOME, { x: homeX, y: homeY, size });
  };

  const dropMap = () => {
    backdrop?.drop();
    backdrop = null;
  };

  /** Everything under the layer that moves by itself: fires, floating icons, fireflies. Drawing those costs a phone a lot. */
  let asleep: Animation[] = [];
  const quiet = () => {
    asleep = root.getAnimations({ subtree: true }).filter(({ effect, playState }) => {
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      return playState === "running" && target !== backdrop?.page && !layer.contains(target);
    });
    asleep.forEach((animation) => animation.pause());
  };

  const finish = (ms: number) => {
    if (isOver) return;
    isOver = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("resize", onResize);
    setEntrance(null);
    film?.pause();
    // The last bit of a scene that played to its end may ring out.
    if (t < scene.secs) stopVibrating();
    if (backdrop?.isHeld()) {
      // The map is still there, so it fades away together with the layer.
      backdrop.page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = dropMap;
    } else {
      dropMap();
      movePage(null);
      original.style.visibility = "";
    }
    // The icon on the page starts from rest, which is how the one up here ends.
    place?.getAnimations({ subtree: true }).forEach((animation) => (animation.currentTime = 0));
    delete document.documentElement.dataset.dqFlight;
    asleep.forEach((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      if (target?.isConnected && !target.closest(".dq-backdrop")) animation.play();
    });
    layer.style.pointerEvents = "none";
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = () => {
      layer.remove();
      film?.rewind();
      model.canvas.removeAttribute("style");
      // The question page goes on with it (see CampFigure).
      if (document.querySelector("[data-booth-icon]")) passOnCampModel(icon, model);
      else model.dispose();
    };
  };

  const draw = () => {
    if (isResized) fit();
    isResized = false;
    if (place) findHome(place);
    view.page = null;
    view.hasModel = false;
    const scale = view.ratio * unit;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, left * view.ratio, top * view.ratio);
    scene.draw(g, cast, t, clock);
    model.canvas.style.visibility = view.hasModel ? "" : "hidden";
    if (film) {
      const [x, y] = getShake(t);
      film.place(unit, left, top, x * 0.5, y * 0.5);
    }
    movePage(view.page);
  };

  const tappedAt = performance.now();
  let startedAt = 0;
  let isWaiting = false;
  const step = (now: number) => {
    const passed = now - last;
    last = now;
    // One long wait says nothing about the drawing.
    slow += Math.min(LONGEST_FRAME_MS, passed);
    if (++frames === TRIAL.frames) {
      if (slow / frames > TRIAL.ms && ratio < RATIOS.length - 1) {
        ratio++;
        isResized = true;
      }
      frames = slow = 0;
    }
    const seconds = Math.min(LONGEST_FRAME_MS, Math.max(0, passed)) / 1000;
    clock += seconds;
    const next = film?.show() ?? null;
    const before = t;
    if (film && next !== null) {
      // The film sets the pace, so the rocket always sits right on its flame.
      if (!isReady && t >= scene.opens && !isWaiting) {
        isWaiting = true;
        film.pause();
      }
      if (film.isBroken() || (next < 0.21 && now - startedAt > FILM_LATEST_MS)) {
        finish(SKIP_MS);
        return;
      }
      t = Math.max(t, Math.min(next, t + 0.2));
    } else t = Math.min(t + seconds, isReady ? scene.secs : Math.max(t, scene.opens));
    rumbleBetween(icon, before, t);
    if (isReady && scene.leavesMap && t >= scene.leavesMap) dropMap();
    draw();
    if (t >= scene.secs) finish(MELT_MS);
    else frame = window.requestAnimationFrame(step);
  };

  const start = () => {
    if (isStarted || isOver) return;
    if (!loadFilm()) {
      if (performance.now() - tappedAt > LOAD_LATEST_MS) finish(SKIP_MS);
      else window.setTimeout(start, LOAD_CHECK_MS);
      return;
    }
    isStarted = true;
    if (scene.hasPixels && backdrop) cast.colors = takePixels(backdrop.page, original, { size: BIT * unit, cols: Math.ceil(W / BIT), rows: Math.ceil(H / BIT), left, top }) ?? undefined;
    if (!scene.leavesMap) dropMap();
    film?.play();
    // The page has just been put together. Give it a moment to appear.
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame((now) => {
        last = startedAt = now;
        backdrop?.page.getAnimations().forEach((animation) => animation.cancel());
        step(now);
      });
    });
  };

  // A tap goes straight to the question, as soon as it is there.
  layer.addEventListener("pointerdown", () => {
    if (isReady) finish(SKIP_MS);
    else isSkipped = true;
  });

  root.append(layer);
  fit();
  backdrop = keepBackdrop();
  draw();
  if (backdrop) {
    const { page } = backdrop;
    if (scene.hasFilm) {
      // Trembles right from the tap until the rocket is ready, while it glides to the size at which the scene starts.
      // All in one animation that runs by itself, so it stays smooth while the phone is busy.
      const { a: size, e: toX, f: toY } = new DOMMatrix(page.style.transform);
      const count = Math.ceil(TREMBLE_MS / TREMBLE_STEP_MS);
      const frames = Array.from({ length: count + 1 }, (_, i) => {
        const glide = (1 - Math.cos(Math.PI * Math.min(1, (i * TREMBLE_STEP_MS) / GLIDE_MS))) / 2;
        const far = i === 0 ? 0 : TREMBLE * unit;
        return { transform: `translate(${(toX * glide + Math.sin(i * 2.4) * far).toFixed(2)}px, ${(toY * glide + Math.cos(i * 2.9) * far).toFixed(2)}px) scale(${(1 + (size - 1) * glide).toFixed(4)})` };
      });
      page.animate(frames, { duration: count * TREMBLE_STEP_MS, fill: "forwards" });
    } else if (!scene.leavesMap) {
      const at = page.getBoundingClientRect();
      page.style.transformOrigin = `${rect.left + rect.width / 2 - at.left}px ${rect.top + rect.height / 2 - at.top}px`;
      page.animate([{ transform: "none" }, { transform: `scale(${ZOOM})` }], { duration: LIFT_MS, easing: "ease-in-out", fill: "forwards" });
    }
  }
  rumbleAtTap(icon);
  // The rocket shakes the map first, and then it gets dark.
  canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LIFT_MS, delay: scene.hasFilm ? DARK_AFTER_MS : 0, easing: "ease-in-out", fill: "backwards" });
  if (view.hasModel) {
    original.style.visibility = "hidden";
    // From its place on the map to where the entrance begins
    const size = (rect.width * CAMP_VIEW) / 64;
    const from = `matrix(${size / MODEL_BOX},0,0,${size / MODEL_BOX},${rect.left + (rect.width - size) / 2},${rect.top + (rect.height - size) / 2})`;
    model.canvas.animate([{ transform: from }, { transform: model.canvas.style.transform }], { duration: LIFT_MS, easing: "cubic-bezier(0.3, 0.8, 0.3, 1)" });
  }
  // Hides the icon and holds back the cards of the question page until this is over (see quest-theme.css).
  document.documentElement.dataset.dqFlight = "";
  window.setTimeout(start, START_LATEST_MS);
  setEntrance({
    whenCovered: (go) => window.setTimeout(go, FADE_MS),
    open() {
      if (isReady) return;
      isReady = true;
      place = document.querySelector<HTMLElement>("[data-booth-icon]");
      if (isSkipped || !place) {
        finish(SKIP_MS);
        return;
      }
      quiet();
      if (isWaiting) film?.resume();
      window.setTimeout(start, Math.max(0, tappedAt + LIFT_MS - performance.now()));
    },
  });
  return true;
}

/** Draws the big old map and loads the smoke and the steam ahead of time. */
export function prepareEntrances() {
  getPaper();
  preparePuffs();
  void prepareFilm();
  preparePixels();
}
