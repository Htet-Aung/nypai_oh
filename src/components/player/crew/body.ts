import { ACTS } from "@/components/player/crew/acts";
import type { ActorName } from "@/components/player/crew/crew";
import type { Shots } from "@/components/player/crew/sprites";
import { MID, type Pose, type Stage } from "@/components/player/crew/stage";

/** How to draw it, besides the moment of its act */
export interface Look {
  /** Added to its own pose, without moving the ground */
  nudge?: Pose;
  /** How much shows of what flies around it: thoughts, light, sweat, dirt */
  mood?: number;
  /** Its light bulb is drawn by somebody else. */
  isBulbless?: boolean;
  /** Only what is around the animal is drawn, without itself. */
  isAway?: boolean;
  shade?: number;
}

/** An animal that was tapped. It goes on with its act, but is drawn on the canvas of the entrance. */
export class Body {
  /** Draws the same on its canvas at the camp, for as long as that shows too. */
  echo: ((moment: number, look: Look) => void) | null = null;
  /** Whether the camp showed the last drawing as well */
  isEchoed = false;
  /** How much of this drawing shows already. The two shadows together are as dark as one. */
  shown = 0;
  /** Gives the canvas at the camp back to its own loop. */
  release: () => void = () => undefined;

  constructor(
    private name: ActorName,
    private stage: Stage,
    /** Draws nowhere, only to open the frames */
    private scout: Stage,
    /** The moment of its act when it was tapped */
    readonly from: number
  ) {}

  /** The canvas goes by the size that the animal has on the map. */
  private place({ x, y, size }: { x: number; y: number; size: number }, draw: () => void) {
    const { g } = this.stage;
    const scale = size / this.stage.size;
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.translate(-MID.x, -MID.y);
    draw();
    g.restore();
  }

  /** False if none of its frames are open yet */
  draw(moment: number, at: { x: number; y: number; size: number }, look: Look = {}): boolean {
    const { stage, name } = this;
    setLook(stage, look);
    stage.isMissing = false;
    this.echo?.(wrap(name, moment), { ...look, shade: 1 - this.shown });
    this.isEchoed = !!this.echo;
    this.place(at, () => ACTS[name].draw(stage, wrap(name, moment), Infinity));
    return !stage.isMissing;
  }

  shadow(up: number, at: { x: number; y: number; size: number }, down = 0) {
    setLook(this.stage);
    this.place(at, () => this.stage.shadow(up, down));
  }

  /** Opens the frames of this moment. */
  prepare(moment: number) {
    ACTS[this.name].draw(this.scout, wrap(this.name, moment), Infinity);
  }

  /** Uses these frames from now on, for when the camera comes close. */
  sharpen(clips: Record<string, Shots>) {
    this.stage.add(clips);
  }
}

export const setLook = (stage: Stage, { nudge = {}, mood = 1, isBulbless = false, isAway = false, shade = 1 }: Look = {}) => Object.assign(stage, { nudge, mood, isBulbless, isAway, shade });

const wrap = (name: ActorName, moment: number) => {
  const { ms } = ACTS[name];
  return ((moment % ms) + ms) % ms;
};
