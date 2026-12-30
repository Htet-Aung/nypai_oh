import { memo, type ReactNode } from "react";
import { CampGradients } from "@/components/player/CampArt";
import { CAMP_EARTH, CampTint, Earth } from "@/components/player/CampFloor";
import { DirtTrail } from "@/components/player/DirtTrail";
import type { Trail } from "@/components/player/forest-trail";

/* The forest ground behind a list of camps, one camp per row, and the space each camp stands in. */

/** Space above the first row. */
export const LIST_TOP = 14;
/** The camps are the map's own, drawn smaller. */
const SCALE = 0.53;
/** Wide enough for a whole camp, ground included. */
const SCENE_WIDTH = 144;
/** Lowers the camps to sit level with their cards. */
const getDrop = (rowHeight: number) => (rowHeight - 110) / 2;

/* The ground is drawn at the map's own size and then shrunk along with the camps. */
const MIDDLE_X = SCENE_WIDTH / 2 / SCALE;
const CAMP_IN_ROW = 134;
const YARD_IN_ROW = 196;
/** How far the path goes to the side */
const SWING = 24;

/** The path down the list, swinging from side to side between camps. */
function getListTrail(campCount: number, rowHeight: number, hasYard: boolean): Trail {
  const step = rowHeight / SCALE;
  const top = (LIST_TOP + getDrop(rowHeight)) / SCALE;
  const start = top + CAMP_IN_ROW - step;
  // Ends at the cabin door, or runs on out of sight.
  const end = hasYard ? top + YARD_IN_ROW + campCount * step : top + CAMP_IN_ROW + campCount * step;
  const distances = Array.from({ length: Math.ceil((end - start) / 6) + 1 }, (_, i) => i * 6);
  return {
    points: distances.map((d) => ({ x: MIDDLE_X + Math.sin((d / step) * Math.PI) * SWING, y: start + d })),
    distances,
    stopDistances: [...Array.from({ length: campCount }, (_, i) => (i + 1) * step), distances[distances.length - 1]],
  };
}

/** Where the path is at this height of the list */
export const getListPathX = (y: number, rowHeight: number) =>
  (MIDDLE_X + Math.sin(((y - (LIST_TOP + getDrop(rowHeight)) - CAMP_IN_ROW * SCALE) / rowHeight + 1) * Math.PI) * SWING) * SCALE;

/** One piece of ground for the whole list, layered the same way as the map's forest floor. */
export const ListGround = memo(function ListGround({
  solvedKey,
  groundKey,
  rowHeight,
  hasYard = false,
}: {
  /** "1" or "0" per camp. */
  solvedKey: string;
  /** Ground colours, joined with commas. */
  groundKey: string;
  rowHeight: number;
  /** The list ends with the cabin. */
  hasYard?: boolean;
}) {
  const grounds = groundKey.split(",");
  const step = rowHeight / SCALE;
  const top = (LIST_TOP + getDrop(rowHeight)) / SCALE;
  const campY = (i: number) => top + CAMP_IN_ROW + i * step;
  return (
    <svg
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
      width={SCENE_WIDTH}
      height={LIST_TOP + (grounds.length + (hasYard ? 1 : 0)) * rowHeight}
      aria-hidden="true"
    >
      <CampGradients />
      <g transform={`scale(${SCALE})`}>
        {grounds.map((_, i) => (
          <g key={i} transform={`translate(${MIDDLE_X} ${campY(i)})`}>
            <Earth {...CAMP_EARTH} seed={4 + i} isSolved={solvedKey[i] === "1"} />
          </g>
        ))}
        {hasYard ? (
          <g transform={`translate(${MIDDLE_X} ${top + YARD_IN_ROW + grounds.length * step})`}>
            <Earth rx={118} ry={28} />
          </g>
        ) : null}
        <DirtTrail trail={getListTrail(grounds.length, rowHeight, hasYard)} />
        {grounds.map((color, i) => (
          <g key={i} transform={`translate(${MIDDLE_X} ${campY(i)})`}>
            <CampTint color={color} seed={3 + i} />
          </g>
        ))}
      </g>
    </svg>
  );
});

/** Holds a camp or the cabin, drawn at map size, in its row. */
export function CampScene({ width, rowHeight, children }: { width: number; rowHeight: number; children: ReactNode }) {
  return (
    <span className="relative block h-full shrink-0" style={{ width: SCENE_WIDTH }}>
      <span
        className="absolute left-1/2 block origin-top"
        style={{ top: getDrop(rowHeight), width, marginLeft: -width / 2, transform: `scale(${SCALE})` }}
      >
        {children}
      </span>
    </span>
  );
}
