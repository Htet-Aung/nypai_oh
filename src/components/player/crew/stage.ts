import { clamp, easeOut, random, TAU } from "@/components/player/crew/math";
import type { Shared, Shots } from "@/components/player/crew/sprites";

/** The canvas of an animal, with room around it for jumps and things that fly off. Its middle is at MID. */
export const BOX = { width: 236, height: 276 };
export const MID = { x: 118, y: 168 };

export interface Pose {
  x?: number;
  y?: number;
  /** Squashes it onto its feet, or stretches it when below zero */
  squash?: number;
  lean?: number;
  /** How much bigger it is, because it is closer */
  grow?: number;
}

/** Something that happens at a moment of its own, for the owl and the fish */
export interface Happening {
  at: number;
  lasts: number;
  kind?: "flap" | "look" | "hop";
  flaps: number;
  path: number;
  isFlipped: boolean;
  height: number;
  scale: number;
}

/** Makes up what happens when, as time goes on, so it is never the same twice. */
export class Plan {
  private list: Happening[] = [];
  private end = 0;
  private seed = Math.floor(Math.random() * 1e5);

  constructor(private isPond: boolean) {}

  private next = () => random(++this.seed);

  private grow(t: number) {
    while (this.end < t + 4000) {
      const last = this.list[this.list.length - 1];
      const e: Happening = { at: 0, lasts: 0, flaps: 0, path: 0, isFlipped: false, height: 0, scale: 1 };
      if (this.isPond) {
        e.at = this.end + 1400 + this.next() * 6500;
        e.path = Math.floor(this.next() * 4);
        if (e.path === last?.path) e.path = (e.path + 1) % 4;
        e.isFlipped = this.next() < 0.5;
        e.height = 40 + this.next() * 24;
        e.lasts = 880 + this.next() * 180;
        e.scale = 0.85 + this.next() * 0.35;
        // Now and then two of them are out at once.
        this.end = e.at + (this.next() < 0.28 ? -900 : e.lasts);
      } else {
        e.at = this.end + 900 + this.next() * 4200;
        const kinds = (["flap", "look", "hop"] as const).filter((kind) => kind !== last?.kind);
        e.kind = kinds[Math.floor(this.next() * kinds.length)];
        e.flaps = 2 + Math.floor(this.next() * 4);
        e.height = 15 + this.next() * 8;
        e.lasts = e.kind === "flap" ? e.flaps * 300 : e.kind === "look" ? 3000 + this.next() * 900 : 900 * (1 + Math.floor(this.next() * 3));
        this.end = e.at + e.lasts;
      }
      this.list.push(e);
      if (this.list.length > 12) this.list.shift();
    }
  }

  now(t: number): Happening | undefined {
    this.grow(t);
    return this.list.find((e) => t >= e.at && t < e.at + e.lasts);
  }

  /** Also the ones that just ended, which still make ripples */
  recent(t: number): Happening[] {
    this.grow(t);
    return this.list.filter((e) => t >= e.at && t < e.at + e.lasts + 1100);
  }
}

/** The owl on its way through the air */
export interface Airborne {
  /** Milliseconds since it left the ground */
  t: number;
  /** From 0 while it stands to 1 when it leaves the ground */
  crouch: number;
  /** How much of the time of the flight is over */
  part: number;
  /** From 0 when its feet touch the ground to 1 when it stands still */
  settled: number;
  /** Which way it flies, in radians (see owl-flight.ts) */
  facing: number;
}

/** Draws one animal: its frames, its shadow, and what flies around it. */
export class Stage {
  /** Set by an animal that is above the clouds */
  isHigh = false;
  /** Set when none of the frames of a pose were open yet, so the animal is missing from the drawing */
  isMissing = false;
  /** What the entrances change about a tapped animal (see body.ts) */
  nudge: Pose = {};
  mood = 1;
  isBulbless = false;
  /** Only what is around the animal is drawn: somebody else draws the animal itself. */
  isAway = false;
  /** How dark its shadow is, from 0 to 1 */
  shade = 1;
  /** Null while the owl is on the ground */
  airborne: Airborne | null = null;

  constructor(
    readonly g: CanvasRenderingContext2D,
    readonly size: number,
    private clips: Record<string, Shots>,
    readonly shared: Shared,
    readonly plan: Plan
  ) {}

  /** One frame of a clip, from 0 at its start to 1 at its end */
  pose(clip: string, progress: number, own: Pose = {}) {
    if (this.isAway) return;
    const { nudge } = this;
    const [x, y, squash, lean, grow] = (["x", "y", "squash", "lean", "grow"] as const).map((key) => (own[key] ?? 0) + (nudge[key] ?? 0));
    const frames = this.clips[clip];
    const picture = frames.get(Math.round(clamp(progress) * (frames.length - 1))) ?? this.clips.base?.get(0);
    if (!picture) {
      this.isMissing = true;
      return;
    }
    const { g } = this;
    const size = this.size * (1 + grow);
    const wide = size / 0.76;
    g.save();
    g.translate(MID.x + x, MID.y + y + size * 0.38);
    g.rotate(lean);
    g.scale(1 + squash * 0.6, 1 - squash);
    g.drawImage(picture, -wide / 2, -wide / 2 - size * 0.38, wide, wide);
    g.restore();
  }

  /** More clips that came later */
  add(clips: Record<string, Shots>) {
    Object.assign(this.clips, clips);
  }

  has(clip: string) {
    return clip in this.clips;
  }

  /** Gets a whole clip ready. */
  want(clip: string) {
    for (let i = 0; i < (this.clips[clip]?.length ?? 0); i++) this.clips[clip].want(i);
  }

  loop(clip: string, t: number, ms: number, pose?: Pose) {
    const { length } = this.clips[clip];
    this.pose(clip, (Math.floor((t / ms) * length) % length) / (length - 1), pose);
  }

  /** Breathes and blinks */
  stand(t: number, pose: Pose = {}) {
    const blink = t % 3100;
    this.pose("base", blink > 2700 && blink < 2880 ? 1 - Math.abs(blink - 2790) / 90 : 0, { squash: 0.012 * Math.sin(t * 0.0032), ...pose });
  }

  /** `down` goes to 1 while the animal lies on its belly, for those that have a shadow for that. */
  shadow(up = 0, down = 0) {
    const picture = this.clips.shadow.get(0);
    const lying = down > 0 && this.clips.shadow.length > 1 ? this.clips.shadow.get(1) : undefined;
    if (!picture || this.isAway) return;
    const { g } = this;
    const wide = (this.size / 0.7) * (1 - up * 0.0022);
    g.save();
    const alpha = Math.max(0, 1 - up / 130) * this.shade;
    g.globalAlpha = lying ? alpha * (1 - down) : alpha;
    g.translate(MID.x + up * 0.25, MID.y + up * 0.02);
    g.drawImage(picture, -wide / 2, -wide / 2, wide, wide);
    if (lying) {
      g.globalAlpha = alpha * down;
      g.drawImage(lying, -wide / 2, -wide / 2, wide, wide);
    }
    g.restore();
  }

  picture(image: CanvasImageSource, x: number, y: number, size: number, turn = 0, alpha = 1) {
    if (alpha <= 0 || size <= 0) return;
    const { g } = this;
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    g.translate(MID.x + x, MID.y + y);
    g.rotate(turn);
    g.drawImage(image, -size / 2, -size / 2, size, size);
    g.restore();
  }

  /** Dirt that is thrown out and falls down again */
  spray(t: number, from: number, to: number, every: number, { x = 0, y = 50, across = 60, up = 120, size = 13, life = 620, gap = 0 }) {
    for (let i = Math.max(0, Math.floor((t - from - life) / every)); from + i * every < Math.min(t, to); i++) {
      const k = (t - from - i * every) / life;
      if (k < 0 || k > 1) continue;
      const s = (k * life) / 1000;
      const side = i % 2 ? 1 : -1;
      this.picture(
        this.shared.clod[0],
        x + side * gap + side * across * (0.35 + random(i * 3 + 1)) * s * 1.6,
        y - up * (0.6 + 0.7 * random(i + 8)) * s * 1.5 + 330 * s * s,
        size * (0.6 + 0.7 * random(i + 4)),
        k * 5 * side,
        this.mood * (k > 0.75 ? (1 - k) * 4 : 1)
      );
    }
  }

  dust(t: number, at: number, count: number, { reach, size, ms }: { reach: number; size: number; ms: number }) {
    const k = (t - at) / ms;
    if (k <= 0 || k >= 1) return;
    for (let i = 0; i < count; i++) {
      const way = (i / count) * TAU + 0.3;
      const far = easeOut(k);
      this.picture(this.shared.puff[i % 5], Math.cos(way) * reach * far, 52 + Math.sin(way) * reach * 0.28 * far - 12 * far, size * (0.5 + 0.6 * random(i)) * (1 + k * 0.6), way, (1 - k) * 0.9);
    }
  }
}

/** Where a point on an animal is in its picture, seen by the camera that took it */
export function onScreen([x, height, z]: [number, number, number], size: number): [x: number, y: number, scale: number] {
  const turn = -0.32;
  const tilt = 0.3;
  const y = height + 0.04;
  const across = x * Math.cos(turn) - z * Math.sin(turn);
  const [c, n] = [Math.cos(tilt), Math.sin(tilt)];
  const upward = -n * Math.sin(turn) * x + c * y - n * Math.cos(turn) * z;
  const closer = c * Math.sin(turn) * x + n * y + c * Math.cos(turn) * z;
  const scale = 6 / (6 - closer);
  const unit = (size / 2) * 0.84;
  return [across * scale * unit, -upward * scale * unit, scale];
}
