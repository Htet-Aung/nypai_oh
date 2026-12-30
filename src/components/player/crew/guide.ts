import { Clip, loadPack } from "@/components/player/crew/sprites";

/*
 * The owl up close: it flies, lands, waves and talks. These frames are bigger than the ones for the map (see acts.ts),
 * because it is much bigger on the screen when it welcomes the player.
 */

export type GuideClip = "fly0" | "fly1" | "fly2" | "fly3" | "fly4" | "land" | "wave" | "talk" | "up";
/** How much of a frame the owl takes up, and how far down its feet are */
export const GUIDE_FILLS = 0.76;
export const GUIDE_FEET = 0.79;
const PIXELS = 380;
const AHEAD_MS = 260;
const FLAP_MS = 330;
export const WAVE_MS = 1300;
export const TALK_MS = 2500;

export const loadGuide = () => loadPack("owl-fly");

/** The owl on the map, flapping towards every side: "dir0" comes towards the player, and "dir4" goes to the right. */
export const DIRECTIONS = 16;
export const loadFlight = () => loadPack("owl-around");

export class Guide {
  private clips: Partial<Record<string, Clip>> = {};
  private shown: ImageBitmap | undefined;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = canvas.height = PIXELS;
  }

  async load() {
    const pack = await loadGuide();
    this.clips = Object.fromEntries(Object.entries(pack).map(([name, blobs]) => [name, new Clip(blobs)]));
  }

  /** Opens whole clips ahead of time. */
  want(...names: GuideClip[]) {
    for (const name of names) {
      const clip = this.clips[name];
      for (let i = 0; clip && i < clip.length; i++) clip.want(i);
    }
  }

  /** One frame of a clip, from 0 at its start to 1 at its end */
  pose(name: GuideClip, progress: number) {
    const clip = this.clips[name];
    if (clip) this.show(clip.get(Math.round(Math.min(1, Math.max(0, progress)) * (clip.length - 1))));
  }

  /** A clip that goes round and round, once in `ms` */
  loop(name: GuideClip, t: number, ms: number) {
    const clip = this.clips[name];
    if (!clip) return;
    const at = (time: number) => Math.floor((Math.max(0, time) / ms) * clip.length) % clip.length;
    clip.want(at(t + AHEAD_MS));
    this.show(clip.get(at(t)));
  }

  /** Flaps. `way` is where it flies: from -1 for left to 1 for right. */
  fly(way: number, t: number) {
    this.loop(`fly${Math.round((Math.min(1, Math.max(-1, way)) + 1) * 2)}` as GuideClip, t, FLAP_MS);
  }

  private show(frame: ImageBitmap | undefined) {
    if (!frame || frame === this.shown) return;
    const g = this.canvas.getContext("2d");
    if (!g) return;
    this.shown = frame;
    g.clearRect(0, 0, PIXELS, PIXELS);
    g.drawImage(frame, 0, 0, PIXELS, PIXELS);
  }
}
