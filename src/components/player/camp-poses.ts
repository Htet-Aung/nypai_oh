import { CAMP_VIEW, createCampModel, takeCampModel } from "@/components/quest/camp-model";
import type { ClayIconName } from "@/components/quest/ClayIcons";

/*
 * How the 3D camp icons turn while they stand on the question page. CSS moves them up, down and sideways.
 */

/** The size of a camp's icon in pixels (see CampCharacter) */
const ICON_PX = 124;

/** How a model is turned at a moment of its move, in degrees. The part is the needle or the top coin. */
interface Pose {
  /** 0 to 1 */
  at: number;
  tip?: number;
  spin?: number;
  partSpin?: number;
  partRoll?: number;
  /** In units of the drawing, which is 64 high */
  partUp?: number;
}

type Poses = Partial<Record<ClayIconName, Pose[]>>;

/** Over and over, with plenty of rest in between */
const STANDING: Poses = {
  robot: [{ at: 0 }, { at: 0.2 }, { at: 0.3, spin: -30, tip: -3 }, { at: 0.42, spin: -30, tip: -3 }, { at: 0.56, spin: 28, tip: 4 }, { at: 0.68, spin: 28, tip: 4 }, { at: 0.8 }, { at: 1 }],
  shield: [{ at: 0 }, { at: 0.35 }, { at: 0.75, spin: 360 }, { at: 1, spin: 360 }],
  coins: [{ at: 0 }, { at: 0.35 }, { at: 0.4, partUp: 18, partSpin: 180 }, { at: 0.45, partSpin: 360 }, { at: 1, partSpin: 360 }],
  cloud: [{ at: 0 }, { at: 0.25, spin: 16, tip: -5 }, { at: 0.5 }, { at: 0.75, spin: -16, tip: 5 }, { at: 1 }],
  compass: [
    { at: 0 },
    { at: 0.14, partRoll: 64 },
    { at: 0.22, partRoll: 46 },
    { at: 0.36, partRoll: 52, tip: -16, spin: 22 },
    { at: 0.52, partRoll: -72, tip: -10, spin: -20 },
    { at: 0.62, partRoll: -54 },
    { at: 0.8 },
    { at: 1 },
  ],
  rocket: [{ at: 0 }, { at: 0.2 }, { at: 0.8, spin: 360 }, { at: 1, spin: 360 }],
  gem: [{ at: 0 }, { at: 0.2 }, { at: 0.8, spin: 360 }, { at: 1, spin: 360 }],
};

export interface CampFigure {
  canvas: HTMLCanvasElement;
  /** 0 to 1 */
  pose: (progress: number) => void;
  /** Hides the picture under the model, or shows it again. */
  setShown: (isShown: boolean) => void;
  dispose: () => void;
}

/** Puts a 3D model on top of the picture in a camp's icon. Null without 3D, so the picture stays. */
export function addFigure(character: HTMLElement, icon: ClayIconName): CampFigure | null {
  const poses = STANDING[icon];
  const model = poses && (takeCampModel(icon) ?? createCampModel(icon, (ICON_PX / 64) * Math.min(2.5, window.devicePixelRatio || 1)));
  if (!poses || !model) return null;
  const size = (ICON_PX * CAMP_VIEW) / 64;
  const edge = `${(ICON_PX - size) / 2}px`;
  Object.assign(model.canvas.style, { position: "absolute", left: edge, top: edge, width: `${size}px`, height: `${size}px`, maxWidth: "none", pointerEvents: "none" });
  // The cloud and the rocket float on a layer of their own.
  (character.querySelector(".dq-drift, .dq-hover") ?? character.querySelector("svg")?.closest("span.relative") ?? character).append(model.canvas);
  return {
    canvas: model.canvas,
    pose(progress) {
      const next = Math.max(1, poses.findIndex(({ at }) => at >= progress));
      const [a, b] = [poses[next - 1], poses[next]];
      const t = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, (progress - a.at) / (b.at - a.at))))) / 2;
      const get = (key: Exclude<keyof Pose, "at">) => (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * t;
      model.set("partSpin", (get("partSpin") * Math.PI) / 180);
      model.set("partRoll", (get("partRoll") * Math.PI) / 180);
      model.set("partUp", get("partUp"));
      model.draw(get("tip"), get("spin"));
    },
    // See quest-theme.css
    setShown: (isShown) => character.toggleAttribute("data-modelled", isShown),
    dispose() {
      character.removeAttribute("data-modelled");
      model.dispose();
    },
  };
}
