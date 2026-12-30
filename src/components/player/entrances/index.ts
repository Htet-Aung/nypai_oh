import { ACTS } from "@/components/player/crew/acts";
import { ANIMAL_SIZE, campPicture, getAnimal, type AnimalName } from "@/components/player/crew/crew";
import { setArrival, takeOver, wakeUp } from "@/components/player/crew/actors";
import type { Body } from "@/components/player/crew/body";
import { loadPack, loadShared, openAll } from "@/components/player/crew/sprites";
import { BOX, MID } from "@/components/player/crew/stage";
import { keepBackdrop } from "@/components/player/entrances/backdrop";
import { getFilm, prepareFilm, type Film } from "@/components/player/entrances/film";
import { prepareFire } from "@/components/player/entrances/burn";
import { idea } from "@/components/player/entrances/idea";
import { between, clamp, follow, H, setShadow, smooth, W, type Leg, type Performer, type Scene, type Show, type Spot, type Zoom } from "@/components/player/entrances/kit";
import { launch } from "@/components/player/entrances/launch";
import { pit } from "@/components/player/entrances/pit";
import { rumbleAtTap, rumbleBetween } from "@/components/player/entrances/rumble";
import { trail } from "@/components/player/entrances/trail";
import { vault } from "@/components/player/entrances/vault";
import { wool } from "@/components/player/entrances/wool";
import { setEntrance } from "@/components/quest/camp-flight";
import { stopVibrating } from "@/components/quest/vibrate";
import type { ClayIconName } from "@/components/quest/ClayIcons";

/*
 * The big entrances of the camps. The animal does its act right on the map: nothing is put behind it. What comes out of
 * the act covers the whole screen for a moment, and then clears up to show the question, where the animal already is.
 * It is one move from the map to the question: the act on the map just goes on after the tap (see Body), every scene has
 * a way from any moment of it to its own first pose, and on the question page the animal goes on from its last one.
 */

/** Scenes know their own cast, so here it doesn't matter what is in it. */
const make = <Cast,>(name: AnimalName, scene: Scene<Cast>) => ({
  ...scene,
  async start() {
    const [cast, [shade]] = await Promise.all([scene.load(), loadPack(name).then(({ shadow }) => openAll(shadow))]);
    setShadow(shade);
    return {
      draw: (g: CanvasRenderingContext2D, t: number, at: Spot, show: Show, film: Film | null) => scene.draw(g, t, cast, at, show, film),
      /** Lets go of the big pictures. The small ones are shared. */
      async close() {
        shade.close();
        const shared = new Set<unknown>(Object.values(await loadShared()));
        for (const part of Object.values(cast as Record<string, unknown>)) {
          if (shared.has(part)) continue;
          for (const picture of Array.isArray(part) ? part.flat() : [part]) if (picture instanceof ImageBitmap) picture.close();
        }
      },
    };
  },
});
const SCENES = { fox: make("fox", idea), hedgehog: make("hedgehog", vault), squirrel: make("squirrel", pit), sheep: make("sheep", wool), bear: make("bear", trail), rabbit: make("rabbit", launch) } satisfies Record<AnimalName, unknown>;
const FADE_MS = 140;
/** The entrance is above the clouds, and the camp is below them. In this time the animal comes up through them. */
const EMERGE_MS = 300;
/** It notices the tap: it ducks a little and comes up again, on top of whatever it is doing. */
const NOTICE_MS = 340;
const notice = (since: number) => {
  const k = Math.min(1, since / NOTICE_MS);
  return 0.09 * Math.sin(k * Math.PI * 2) * (1 - k);
};
/** Its frames are opened this long before they show. */
const AHEAD_MS = 420;
const AHEAD_STEP_MS = 40;
/** Without the question or the pictures by then, the question just opens. */
const LOAD_LATEST_MS = 2500;
/** A film that has not moved by now never will. */
const FILM_LATEST_MS = 1500;
/** A slow frame doesn't skip a part of the scene. */
const LONGEST_FRAME_MS = 50;
const LONGEST_JUMP_MS = 200;
/** This far apart, a film and a drawing that don't have to fit exactly close in on each other, by this part of it every frame. */
const LOOSE_MS = 150;
const CATCH_UP = 0.06;
const SKIP_MS = 240;
const SETTLED_MS = 700;
/** Canvas pixels to a pixel of the screen. Goes down a step whenever a few frames in a row are too slow. */
const RATIOS = [2.25, 1.7, 1.25];
const TRIAL = { frames: 8, ms: 21 };

/** Plays the entrance of a camp. False if it has none, or can't be drawn here, so the simple one can play. */
export function playEntrance(original: HTMLElement, icon: ClayIconName): boolean {
  const name = getAnimal(icon);
  let [width, height] = [window.innerWidth, window.innerHeight];
  // They are made for an upright screen.
  if (!name || width > height * 0.85) return false;
  const scene = SCENES[name];
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g) return false;
  const layer = document.createElement("div");
  layer.className = "dq-flight dq-entrance";
  layer.setAttribute("aria-hidden", "true");
  layer.append(canvas);

  let cast: Awaited<ReturnType<typeof scene.start>> | null = null;
  let isBroken = false;
  scene.start().then(
    (ready) => {
      cast = ready;
      if (isOver) void cast.close();
    },
    () => (isBroken = true)
  );
  const pace = scene.film?.pace;
  const paceBack = pace?.map(([at, second]): [number, number] => [second, at]);
  let film: Film | null = null;
  /** False while the film is still loading */
  const loadFilm = () => {
    if (!scene.film || film) return true;
    film = getFilm(scene.film.name);
    if (!film) {
      void prepareFilm(scene.film.name);
      return false;
    }
    film.rewind();
    film.unlock();
    return true;
  };
  loadFilm();

  const root = document.querySelector(".dq") ?? document.body;
  const rect = original.getBoundingClientRect();
  const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  let [unit, left, top] = [1, 0, 0];
  /** Where the animal is */
  const spot: Spot = { x: 0, y: 0, size: ANIMAL_SIZE };
  let ratio = 0;
  let pixels = 1;
  /** Fits the scene to the screen, which changes when the address bar of a phone comes or goes. */
  const fit = () => {
    if (layer.isConnected) [width, height] = [layer.clientWidth, layer.clientHeight];
    unit = Math.max(width / W, height / H);
    [left, top] = [(width - W * unit) / 2, (height - H * unit) / 2];
    pixels = Math.min(RATIOS[ratio], window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    Object.assign(spot, { x: (from.x - left) / unit, y: (from.y - top) / unit, size: rect.width / unit });
  };
  let isResized = false;
  const onResize = () => (isResized = true);
  window.addEventListener("resize", onResize);
  // Back to the map with the button of the browser
  const onLeave = () => finish(SKIP_MS);
  window.addEventListener("popstate", onLeave);

  let backdrop: ReturnType<typeof keepBackdrop> = null;
  let stage: HTMLElement | null = null;
  let isReady = false;
  let isSkipped = false;
  let isOver = false;
  let isStarted = false;
  let isOpen = false;
  let isFilmOn = false;
  let filmFrom = 0;
  let frame = 0;
  let frames = 0;
  let slow = 0;
  let last = 0;
  let t = scene.from;
  /** The time of the scene when it began */
  let starts = scene.from;
  /** The animal goes on with its act from the moment of the tap. */
  let body: Body | null = null;
  let bodyFrom = 0;
  let route: Leg[] = [];
  const tappedAt = performance.now();
  const sinceTap = () => performance.now() - tappedAt;
  let shaking = 0;
  /** The question is not there yet when the scene opens up onto it. */
  let isHolding = false;

  /** Shakes the question page along with the drawing. */
  const movePage = (x: number, y: number) => {
    const isMoved = x !== 0 || y !== 0;
    if (!stage && isMoved) {
      stage = document.querySelector<HTMLElement>(".dq-stage");
      if (stage) Object.assign(stage.style, { animation: "none", willChange: "transform" });
    }
    if (!stage) return;
    if (isMoved) {
      stage.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      return;
    }
    const page = stage;
    stage = null;
    for (const property of ["transform", "animation"]) page.style.removeProperty(property);
    // Letting go of its layer repaints the whole page, so that waits until everything stands still.
    window.setTimeout(() => page.style.removeProperty("will-change"), SETTLED_MS);
  };

  /** Where the page with the map begins, before the camera moves in on it or the ground shakes */
  let mapAt: { x: number; y: number } | null = null;
  let mapZoom: Zoom | null = null;
  const moveMap = (shakeX: number, shakeY: number) => {
    if (!backdrop || !(mapAt || mapZoom || shakeX || shakeY)) return;
    const { page } = backdrop;
    if (!mapAt) {
      const { left: x, top: y } = page.getBoundingClientRect();
      mapAt = { x, y };
      Object.assign(page.style, { animation: "none", transformOrigin: "0 0", willChange: "transform" });
    }
    const { from: at, to, scale } = mapZoom ?? { from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, scale: 1 };
    // The signs would only be in the way (see quest-theme.css).
    if (scale > 1.06) page.dataset.closingIn = "";
    const [x, y] = [left + to.x * unit - mapAt.x - scale * (left + at.x * unit - mapAt.x), top + to.y * unit - mapAt.y - scale * (top + at.y * unit - mapAt.y)];
    page.style.transform = `translate(${(x + shakeX).toFixed(2)}px, ${(y + shakeY).toFixed(2)}px) scale(${scale.toFixed(4)})`;
  };

  const dropMap = () => {
    delete backdrop?.page.dataset.closingIn;
    if (mapAt && backdrop) for (const property of ["transform", "animation", "will-change"]) backdrop.page.style.removeProperty(property);
    mapAt = null;
    backdrop?.drop();
    backdrop = null;
  };

  /** The drawing covers everything, so the question can take the place of the map behind it. */
  const openUp = () => {
    isOpen = true;
    dropMap();
    document.documentElement.dataset.dqCards = "";
    if (scene.arrives === undefined) document.documentElement.dataset.dqHome = "";
    // The page stands still from the first moment that it can be seen: nothing on it may still be on its way.
    const page = document.querySelector<HTMLElement>(".dq-stage");
    for (const animation of page?.getAnimations({ subtree: true }) ?? []) {
      const { effect } = animation;
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      if (effect && (target === page || target?.classList.contains("dq-rise")) && Number.isFinite(effect.getComputedTiming().endTime)) animation.finish();
    }
    wake();
  };

  /** Where the animal belongs on the question page. This first one is only for a page that shows no animal. */
  let camp: Spot = { x: W / 2, y: 200, size: ANIMAL_SIZE };
  /** The window that the map is seen through */
  const view = original.closest(".dq-forest-box")?.getBoundingClientRect();
  let waited = 0;
  const performer: Performer = {
    from: 0,
    starts,
    momentAt: (at) => follow(performer.from, route, at - starts),
    act: (at, place, look = {}) => void body?.draw(performer.momentAt(at), place, { ...look, nudge: { ...look.nudge, squash: (look.nudge?.squash ?? 0) + notice(waited + at - starts) } }),
    shadow: (up, place, down) => body?.shadow(up, place, down),
    sharpen: (clips) => body?.sharpen(clips),
  };
  const show: Show = {
    body: performer,
    shake: (by) => (shaking = Math.max(shaking, by)),
    floor: () => (height - top) / unit,
    zoomMap: (zoom) => (mapZoom = zoom),
    camp() {
      // Measured from the page, which may be shaking
      const page = document.querySelector<HTMLElement>(".dq-stage");
      const icon = page?.querySelector("[data-booth-icon]")?.getBoundingClientRect();
      if (page && icon) {
        const corner = page.getBoundingClientRect();
        camp = { x: (icon.left - corner.left + icon.width / 2 - left) / unit, y: (icon.top - corner.top - window.scrollY + icon.height / 2 - top) / unit, size: icon.width / unit };
      }
      return camp;
    },
    onMap(paint) {
      g.save();
      if (view) {
        g.beginPath();
        g.rect((view.left - left) / unit, (view.top - top) / unit, view.width / unit, view.height / unit);
        g.clip();
      }
      paint();
      g.restore();
    },
  };

  /** What moves by itself on the question page. Nobody sees that until the scene opens up. The map in front of it goes on. */
  let asleep: Animation[] = [];
  const quiet = () => {
    asleep = root.getAnimations({ subtree: true }).filter(({ effect, playState }) => {
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      return playState === "running" && !backdrop?.page.contains(target) && !layer.contains(target);
    });
    asleep.forEach((animation) => animation.pause());
  };
  const wake = () => {
    for (const animation of asleep) if (animation.playState === "paused") animation.play();
    asleep = [];
  };

  const finish = (ms: number) => {
    if (isOver) return;
    isOver = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("popstate", onLeave);
    setEntrance(null);
    film?.pause();
    // The last bit of a scene that played to its end may ring out.
    if (t < scene.ms) stopVibrating();
    if (backdrop?.isHeld()) {
      // The map is still there, so it fades away together with the layer.
      backdrop.page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = dropMap;
    } else {
      dropMap();
      movePage(0, 0);
      original.style.visibility = "";
    }
    delete document.documentElement.dataset.dqFlight;
    delete document.documentElement.dataset.dqCards;
    delete document.documentElement.dataset.dqHome;
    setArrival(null);
    body?.release();
    wake();
    layer.style.pointerEvents = "none";
    const clear = () => {
      layer.remove();
      film?.rewind();
      void cast?.close();
    };
    if (ms) layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = clear;
    else clear();
  };

  /** Draws something on the stage, shaken by this much. */
  const paint = (drawing: () => void, shakeX = 0, shakeY = 0) => {
    const scale = pixels * unit;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, (left + shakeX * unit) * pixels, (top + shakeY * unit) * pixels);
    drawing();
  };

  /** For a moment the animal is in both places, in the very same pose, so the clouds in front of it fade away. */
  let isEmerging = true;
  const emerge = () => {
    if (!isEmerging) return;
    const shown = body?.isEchoed ? smooth(clamp(sinceTap() / EMERGE_MS)) : 1;
    canvas.style.opacity = shown < 1 ? shown.toFixed(3) : "";
    if (body) Object.assign(body, { isEchoed: false, shown });
    if (shown < 1) return;
    isEmerging = false;
    if (body) body.echo = null;
    original.style.visibility = "hidden";
  };

  /** The animal while the entrance is still loading. It just goes on. */
  const wait = () => {
    if (isResized) fit();
    isResized = false;
    paint(() => {
      const since = sinceTap();
      const moment = since - bodyFrom + (body?.from ?? 0);
      const isDrawn = body?.draw(moment, spot, { nudge: { squash: notice(since) } });
      for (let ahead = AHEAD_STEP_MS; ahead <= AHEAD_MS; ahead += AHEAD_STEP_MS) body?.prepare(moment + ahead);
      if (isDrawn) return;
      // Its picture stands in for it until its frames are open.
      const still = original.querySelector("img");
      const size = spot.size / ANIMAL_SIZE;
      if (still?.complete && still.naturalWidth) g.drawImage(still, spot.x - MID.x * size, spot.y - MID.y * size, BOX.width * size, BOX.height * size);
    });
    emerge();
  };

  const draw = () => {
    if (!cast) return;
    if (isResized) fit();
    isResized = false;
    shaking = shaking < 0.2 ? 0 : shaking * 0.86;
    const [shakeX, shakeY] = [shaking * Math.sin(t * 0.11), shaking * Math.cos(t * 0.137)];
    const { draw: drawScene } = cast;
    paint(() => drawScene(g, t, spot, show, isFilmOn ? film : null), shakeX, shakeY);
    if (!isOpen) for (const ahead of [AHEAD_MS / 4, AHEAD_MS / 2, AHEAD_MS]) body?.prepare(performer.momentAt(t + ahead));
    emerge();
    if (isOpen) movePage(shakeX * unit, shakeY * unit);
    else moveMap(shakeX * unit, shakeY * unit);
  };

  /** The film sets the pace once it plays, so the drawing always fits it. False if it will never play. */
  const followFilm = (now: number, passed: number): boolean => {
    if (!film || !pace || !paceBack || t < pace[0][0]) return true;
    const speed = ((between(pace, t + 20) - between(pace, t)) / 20) * 1000;
    if (!isFilmOn) {
      isFilmOn = true;
      filmFrom = now;
      film.play(speed, between(pace, t));
    }
    if (film.isBroken()) return false;
    const second = film.show();
    // It is over, and the rest of the scene goes on without it.
    if (second === null || t >= pace[pace.length - 1][0]) return true;
    if (!film.isShowing() && now - filmFrom > FILM_LATEST_MS) return false;
    film.setSpeed(speed);
    const start = t - passed;
    const at = between(paceBack, second);
    if (scene.film?.isLoose && Math.abs(at - t) < LOOSE_MS) {
      t = Math.max(start, t + (at - t) * CATCH_UP);
      return true;
    }
    t = Math.max(start, Math.min(at, start + LONGEST_JUMP_MS));
    return true;
  };

  const step = (now: number) => {
    const passed = Math.min(LONGEST_FRAME_MS, Math.max(0, now - last));
    last = now;
    slow += passed;
    if (++frames === TRIAL.frames) {
      if (slow / frames > TRIAL.ms && ratio < RATIOS.length - 1) {
        ratio++;
        isResized = true;
      }
      frames = slow = 0;
    }
    const start = t;
    if (!isReady && t + passed >= scene.opens) {
      if (!isHolding) film?.pause();
      isHolding = true;
    } else {
      if (isHolding) film?.resume();
      isHolding = false;
      t += passed;
      if (!followFilm(now, passed)) {
        finish(SKIP_MS);
        return;
      }
    }
    rumbleBetween(name, start, t);
    if (isReady && t >= scene.opens && !isOpen) openUp();
    if (isOpen && scene.arrives !== undefined && t >= scene.arrives) document.documentElement.dataset.dqHome = "";
    draw();
    if (t >= scene.ms) finish(0);
    else frame = window.requestAnimationFrame(step);
  };

  /** The scene takes over from what the animal is doing at this moment. */
  const begin = () => {
    if (!body) return;
    waited = sinceTap();
    performer.from = body.from + waited - bodyFrom;
    const { ms } = ACTS[name];
    performer.from %= ms;
    route = scene.route?.(performer.from) ?? [];
    const lead = route.reduce((sum, leg) => sum + leg.ms, 0);
    starts = performer.starts = t = scene.begins?.(performer.from) ?? scene.from - lead;
    for (let ahead = 0; ahead <= lead + AHEAD_MS; ahead += AHEAD_STEP_MS) body.prepare(performer.momentAt(t + ahead));
    setArrival(scene.home ?? performer.momentAt(scene.arrives ?? scene.opens));
  };

  const start = () => {
    if (isStarted || isOver) return;
    waited = sinceTap();
    wait();
    if (isReady && (isBroken || (waited > LOAD_LATEST_MS && !(cast && loadFilm())))) {
      finish(SKIP_MS);
      return;
    }
    if (!body || !cast || !loadFilm()) {
      frame = window.requestAnimationFrame(start);
      return;
    }
    isStarted = true;
    begin();
    last = performance.now();
    draw();
    frame = window.requestAnimationFrame(step);
  };

  // A tap goes straight to the question, as soon as it is there.
  layer.addEventListener("pointerdown", () => {
    if (isReady) finish(SKIP_MS);
    else isSkipped = true;
  });

  root.append(layer);
  fit();
  backdrop = keepBackdrop();
  // The entrance draws the animal from here on, in the same frame that hides the one on the map.
  body = takeOver(original, g);
  if (!body) {
    wakeUp(name, g).then(
      (awake) => {
        body = awake;
        bodyFrom = sinceTap();
      },
      () => (isBroken = true)
    );
  }
  start();
  rumbleAtTap();
  // Hides the animal and holds back the cards of the question page until this is over (see quest-theme.css).
  document.documentElement.dataset.dqFlight = "";
  setEntrance({
    whenCovered: (go) => window.setTimeout(go, FADE_MS),
    open() {
      if (isReady) return;
      isReady = true;
      if (isSkipped) {
        finish(SKIP_MS);
        return;
      }
      quiet();
    },
  });
  return true;
}

/** Loads what the entrances of these camps need, one after another, so a tap doesn't have to wait. */
export async function prepareEntrances(icons: ClayIconName[], isOver: () => boolean) {
  await loadShared();
  for (const icon of icons) {
    const name = getAnimal(icon);
    if (!name || isOver()) continue;
    // The fox uses the same frames as on the map.
    await loadPack(name === "fox" ? name : `${name}-act`);
    new Image().src = campPicture(name);
    if (name === "bear") await prepareFire();
    if (name === "sheep") await loadPack("shorn");
    const { film } = SCENES[name];
    if (film) await prepareFilm(film.name);
  }
}
