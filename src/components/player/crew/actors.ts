import type { Flight } from "@/components/player/owl-flight";
import { ACTS } from "@/components/player/crew/acts";
import { Body, setLook } from "@/components/player/crew/body";
import { ANIMAL_SIZE, type ActorName } from "@/components/player/crew/crew";
import { loadFlight, loadGuide } from "@/components/player/crew/guide";
import { Clip, loadPack, loadShared, type Pack } from "@/components/player/crew/sprites";
import { BOX, Plan, Stage, type Airborne } from "@/components/player/crew/stage";

/* Runs all the animals on a page from one loop. Only the ones in view move, also on the map while a camp opens. */

export const getActorSize = (name: ActorName) => (name === "owl" ? 80 : ANIMAL_SIZE);
export const PIXELS = 2;
/** Frames are opened this long before they show. */
const AHEAD_MS = 520;
const AHEAD_STEP_MS = 40;
const AHEAD_EVERY = 3;
const LONGEST_FRAME_MS = 100;
/** Phones with a fast screen ask for twice as many frames, which nobody would see here. */
const SHORTEST_FRAME_MS = 10;

interface Actor {
  canvas: HTMLCanvasElement;
  name: ActorName;
  /** Its time so far */
  t: number;
  isGreeting: boolean;
  age: number;
  isInView: boolean;
  isLoading: boolean;
  isReady: boolean;
  frames: number;
  /** Above the clouds */
  isHigh?: boolean;
  /** The camp that was tapped. Its entrance draws the animal for as long as this one is hidden. */
  camp?: HTMLElement;
  /** Its entrance draws it here as well. */
  isTaken?: boolean;
  /** Its page is gone, but still in view behind an entrance (see entrances/backdrop.ts). */
  isLeaving?: boolean;
  stopWatching?: () => void;
  clips?: Record<string, Clip>;
  stage?: Stage;
  /** Goes through the motions a little ahead of time, only to find out which frames are next */
  scout?: Stage;
}

/** The owl on its way: it flaps along with the animation that moves it (see owl-flight.ts). */
interface Trip {
  move: Animation;
  delay: number;
  flight: Flight;
}
const trips = new Map<HTMLElement, Trip>();
/** It crouches and spreads its wings before it sets off, and settles once it is there. */
const TAKE_OFF_MS = 260;
const SETTLES_MS = 220;

/** Lets the owl in `host` fly until the returned function is called. */
export function setTrip(host: HTMLElement, trip: Trip): () => void {
  trips.set(host, trip);
  for (const actor of actors) if (host.contains(actor.canvas)) void learnToFly(actor);
  return () => {
    window.setTimeout(() => {
      if (trips.get(host) === trip) trips.delete(host);
    }, SETTLES_MS);
  };
}

async function learnToFly({ stage }: Actor) {
  if (!stage || stage.has("dir0")) return;
  try {
    // Without the frames that it has already: standing, looking around and so on
    const [{ up, land }, around] = await Promise.all([loadGuide(), loadFlight()]);
    stage.add(openClips({ up, land, ...around }));
    for (const clip of ["up", "land"]) stage.want(clip);
  } catch {
    // It glides instead.
  }
}

/** Where it is in its flight. Null if it stands on the ground. */
function getAirborne(canvas: HTMLCanvasElement): Airborne | null {
  for (const [host, { move, delay, flight }] of trips) {
    if (!host.contains(canvas)) continue;
    const isThere = move.playState === "finished";
    if (isThere && !arrivals.has(move)) arrivals.set(move, performance.now());
    const t = isThere ? flight.duration + performance.now() - (arrivals.get(move) ?? 0) : Number(move.currentTime ?? 0) - delay;
    if (t < -TAKE_OFF_MS || t > flight.duration + SETTLES_MS) return null;
    return { t, crouch: Math.min(1, 1 + t / TAKE_OFF_MS), part: Math.max(0, t / flight.duration), settled: Math.max(0, (t - flight.duration) / SETTLES_MS), facing: flight.facingAt(t / flight.duration) };
  }
  return null;
}
/** When each trip was over. Its own clock stops there. */
const arrivals = new WeakMap<Animation, number>();

const actors = new Set<Actor>();
let loop = 0;
let last = 0;

/** A camp is opening (see player/entrances). */
const isOpening = () => document.documentElement.dataset.dqFlight !== undefined;
/** The entrance of the camp is clearing up, which shows the question page. */
const isHome = () => document.documentElement.dataset.dqHome !== undefined;

async function load(actor: Actor) {
  if (actor.isLoading || actor.stage) return;
  actor.isLoading = true;
  try {
    const { name, canvas } = actor;
    const [shared, pack] = await Promise.all([loadShared(), name === "pond" ? ({} as Pack) : loadPack(name)]);
    const g = canvas.getContext("2d");
    const nowhere = getNowhere();
    if (!g || !nowhere) return;
    const clips = openClips(pack);
    if (actor.isGreeting && arrival !== null) Object.assign(clips, await loadArrival(name));
    actor.clips = clips;
    const plan = new Plan(name === "pond");
    actor.stage = new Stage(g, getActorSize(name), clips, shared, plan);
    actor.scout = new Stage(nowhere, getActorSize(name), clips, shared, plan);
    for (let ahead = 0; ahead <= AHEAD_MS; ahead += AHEAD_STEP_MS) scout(actor, ahead);
    if ([...trips.keys()].some((host) => host.contains(canvas))) void learnToFly(actor);
    // Its picture stays until there is something to draw, which takes longer while the page is busy.
    await Promise.all([clips.base?.start(), clips.shadow?.start(), new Promise((resolve) => window.setTimeout(resolve, 180))]);
    actor.isReady = true;
  } catch {
    // Tries again the next time it comes into view. Until then its picture stays.
  } finally {
    actor.isLoading = false;
  }
}

/** A canvas that nobody sees */
function getNowhere() {
  const blank = document.createElement("canvas");
  blank.width = blank.height = 1;
  return blank.getContext("2d");
}

/** The moment that the animal on the question page goes on from. Null if the page was opened without an entrance. */
let arrival: number | null = null;

export function setArrival(moment: number | null) {
  arrival = moment;
  if (moment === null) return;
  for (const actor of actors) {
    if (!actor.isGreeting) continue;
    Object.assign(actor, { t: moment, age: Infinity, frames: 0 });
    for (let ahead = 0; ahead <= AHEAD_MS; ahead += AHEAD_STEP_MS) scout(actor, ahead);
  }
}

/** These finish what they did in the entrance: the bear takes out a new map, and the hedgehog catches its lock. */
async function loadArrival(name: ActorName): Promise<Record<string, Clip>> {
  if (name !== "bear" && name !== "hedgehog") return {};
  try {
    const { again, throw: thrown, door0 } = await loadPack(`${name}-act`);
    return openClips(name === "bear" ? { again } : { throw: thrown, door0 });
  } catch {
    return {};
  }
}

function scout({ name, scout: stage, t, age, isGreeting }: Actor, ahead: number) {
  const act = ACTS[name];
  if (stage) act.draw(stage, (t + ahead) % act.ms, isGreeting ? age + ahead : Infinity);
}

function clear({ g }: Stage) {
  g.setTransform(PIXELS, 0, 0, PIXELS, 0, 0);
  g.clearRect(0, 0, BOX.width, BOX.height);
}

function draw(actor: Actor) {
  const { canvas, name, stage, t, age, isGreeting } = actor;
  if (!stage) return;
  const act = ACTS[name];
  clear(stage);
  if (name === "owl") stage.airborne = getAirborne(canvas);
  act.draw(stage, t % act.ms, isGreeting ? age : Infinity);
  if (stage.isHigh !== actor.isHigh) {
    actor.isHigh = stage.isHigh;
    // The clouds have a z-index of 3.
    const camp = canvas.closest<HTMLElement>("[data-camp-character]");
    if (camp) camp.style.zIndex = stage.isHigh ? "4" : "";
  }
  if (!canvas.dataset.live) canvas.dataset.live = "";
  if (++actor.frames % AHEAD_EVERY === 0) scout(actor, AHEAD_MS);
}

function remove(actor: Actor) {
  actor.stopWatching?.();
  actors.delete(actor);
}

function run(now: number) {
  if (now - last < SHORTEST_FRAME_MS && now >= last) {
    loop = window.requestAnimationFrame(run);
    return;
  }
  const passed = Math.min(LONGEST_FRAME_MS, Math.max(0, now - last));
  last = now;
  let isBusy = false;
  for (const actor of actors) {
    if (actor.isLeaving) {
      if (isOpening() && actor.canvas.isConnected) isBusy = true;
      else {
        remove(actor);
        continue;
      }
    }
    if (!actor.isInView) continue;
    isBusy = true;
    if (!actor.isReady || actor.canvas.closest(".dq-view-off")) continue;
    if (actor.isTaken || actor.camp?.style.visibility === "hidden") continue;
    // The one on the question page moves from the moment it comes into view.
    if (isOpening() && actor.isGreeting && actor.frames && !isHome()) continue;
    draw(actor);
    actor.t += passed;
    actor.age += passed;
  }
  loop = isBusy ? window.requestAnimationFrame(run) : 0;
}

/** Opens the frames an actor draws with. */
const openClips = (pack: Pack) => Object.fromEntries(Object.entries(pack).map(([clip, blobs]) => [clip, new Clip(blobs)]));

/** Lets the animal in `host` go on with its act on another canvas, from the moment it is at now. Null while its frames are not here yet. */
export function takeOver(host: HTMLElement, g: CanvasRenderingContext2D): Body | null {
  const nowhere = getNowhere();
  for (const actor of actors) {
    const { canvas, name, t, clips, stage, isReady } = actor;
    if (!host.contains(canvas)) continue;
    actor.camp = host;
    if (!nowhere || !clips || !stage || !isReady) return null;
    const [body, scout] = [g, nowhere].map((pen) => new Stage(pen, stage.size, { ...clips }, stage.shared, stage.plan));
    const taken = new Body(name, body, scout, t % ACTS[name].ms);
    actor.isTaken = true;
    taken.echo = (moment, look) => {
      // The bulb that the entrance draws fades in over this one.
      setLook(stage, { ...look, isBulbless: false });
      clear(stage);
      ACTS[name].draw(stage, moment, Infinity);
    };
    taken.release = () => {
      actor.isTaken = false;
      setLook(stage);
    };
    return taken;
  }
  return null;
}

/** The same for an animal that is only a picture */
export async function wakeUp(name: ActorName, g: CanvasRenderingContext2D): Promise<Body> {
  const nowhere = getNowhere();
  if (!nowhere) throw new Error("No canvas");
  const [shared, pack] = await Promise.all([loadShared(), loadPack(name)]);
  const clips = openClips(pack);
  await Promise.all([clips.base?.start(), clips.shadow?.start()]);
  const [body, scout] = [g, nowhere].map((pen) => new Stage(pen, getActorSize(name), { ...clips }, shared, new Plan(false)));
  return new Body(name, body, scout, ACTS[name].still ?? Math.max(0, ACTS[name].start));
}

/** Brings an animal to life on its canvas. Returns a function that lets it go. */
export function addActor(canvas: HTMLCanvasElement, name: ActorName, isGreeting: boolean): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
  const { start, ms } = ACTS[name];
  const actor: Actor = {
    canvas,
    name,
    // On the map each one is somewhere else in its act.
    t: isGreeting ? (arrival ?? start) : ms > 1e6 ? 0 : Math.random() * ms,
    isGreeting,
    age: arrival === null ? 0 : Infinity,
    isInView: false,
    isLoading: false,
    isReady: false,
    frames: 0,
  };
  actors.add(actor);
  const observer = new IntersectionObserver(
    ([entry]) => {
      actor.isInView = entry.isIntersecting;
      if (!actor.isInView) return;
      void load(actor);
      if (loop) return;
      last = performance.now();
      loop = window.requestAnimationFrame(run);
    },
    { rootMargin: "120px" }
  );
  observer.observe(canvas);
  actor.stopWatching = () => observer.disconnect();
  return () => {
    // The map can still be in view while a camp opens, and goes on until it isn't.
    if (isOpening() && loop) actor.isLeaving = true;
    else remove(actor);
  };
}
