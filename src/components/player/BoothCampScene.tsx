"use client";

import { memo, type ReactNode } from "react";
import { CampGradients, CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCharacter } from "@/components/player/CampCharacter";
import { CAMP_EARTH, CampTint, Earth } from "@/components/player/CampFloor";
import { Campfire, TreeSymbols } from "@/components/player/ForestScenery";
import { getBoothTheme } from "@/components/quest/ClayIcons";

/* The question page stands in the same forest as the map, at the camp the player just tapped. */

/** Down one side of the page: x from the edge, y, size, and which tree. */
const TREES: Array<[number, number, number, number]> = [
  [34, 62, 78, 1], [6, 78, 92, 0], [62, 88, 70, 2], [22, 128, 96, 2], [-2, 176, 104, 1],
  ...Array.from({ length: 24 }, (_, i): [number, number, number, number] => [i % 2 ? 8 : -6, 260 + i * 92, 96 + (i % 3) * 10, i % 3]),
];

const TreeLine = memo(function TreeLine({ side }: { side: "left" | "right" }) {
  return (
    <svg
      className={`absolute top-0 h-full w-28 ${side === "left" ? "left-0" : "right-0 -scale-x-100"}`}
      aria-hidden="true"
    >
      {TREES.map(([x, y, size, kind]) => (
        <use key={y} href={`#dq-tree-${side === "left" ? kind : (kind + 1) % 3}`} x={x - size / 3} y={y - size + (side === "left" ? 0 : 14)} width={(size * 2) / 3} height={size} />
      ))}
    </svg>
  );
});

export function BoothForest({ children }: { children: ReactNode }) {
  return (
    <div className="dq-forest dq-booth relative min-h-dvh">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg className="absolute h-0 w-0" aria-hidden="true">
          <CampGradients />
          <TreeSymbols />
        </svg>
        {/* Stays beside the page on wider screens. */}
        <div className="relative mx-auto h-full max-w-md">
          <TreeLine side="left" />
          <TreeLine side="right" />
        </div>
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

/** The booth's camp from the map. The ground glows once the booth is cleared. */
export const BoothCamp = memo(function BoothCamp({ courseCode, isSolved }: { courseCode: string; isSolved: boolean }) {
  const theme = getBoothTheme(courseCode);
  return (
    <div aria-hidden="true" className="relative mx-auto h-[178px] w-[226px]">
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <g transform="translate(113 134)">
          <Earth {...CAMP_EARTH} isSolved={isSolved} />
          <CampTint color={getGroundColor(courseCode)} seed={3} />
        </g>
      </svg>
      <div className="absolute inset-x-0 top-4 h-[166px]">
        <CampGround courseCode={courseCode} accent={theme.accent} isMirrored={false} />
        <Campfire x={196} y={122} isLit />
        <span className="absolute left-1/2 top-0 -ml-[62px]">
          <CampCharacter name={theme.icon} isActive />
        </span>
      </div>
    </div>
  );
});
