"use client";

import { memo } from "react";
import { CampGradients } from "@/components/player/CampArt";
import { BaseCamp } from "@/components/player/BaseCamp";
import { CAMP_EARTH, CampTint, Earth } from "@/components/player/CampFloor";
import { DirtTrail } from "@/components/player/DirtTrail";
import { planForest, type ForestPlan, type Point } from "@/components/player/forest-trail";

/* Artwork for the quest map. Everything here is still, except what sits in its own small element. */

interface TreeSpot extends Point {
  size: number;
  kind: number;
}

/** Trees fill everything that isn't trail or camp, packed closer the deeper you go. */
function plantTrees({ stops, trail, width, height, lake, mountains }: ForestPlan): TreeSpot[] {
  const slots = Math.max(6, Math.round(width / 62));
  const trees: TreeSpot[] = [];
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 40; y < height + 40; y += 34) {
    const depth = y / height;
    for (let slot = 0; slot < slots; slot++) {
      const x = ((slot + random()) / slots) * width;
      const size = 62 + random() * 44;
      const kind = Math.floor(random() * 3);
      if (random() > 0.5 + depth * 0.45) continue;
      if (lake && Math.hypot((x - lake.x) / 172, (y - 22 - lake.y) / 118) < 1) continue;
      if (mountains && Math.abs(x - mountains.x) < 150 && y > mountains.y - 130 && y < mountains.y + 34) continue;
      if (trail.points.some((p) => Math.abs(p.y - y) < 40 && Math.hypot(p.x - x, (p.y - y) * 0.8) < 46)) continue;
      // The tree's foot is at y and it rises above that, so clear more room below a camp than above it.
      if (stops.some((s) => Math.abs(x - s.x) < 132 && y > s.y - 84 && y < s.y + 190)) continue;
      // Trees stand behind the cabin, but not in front of its walls or yard.
      const cabin = stops[stops.length - 1];
      if (y > cabin.y - 100 && y < cabin.y + 235 && Math.abs(x - cabin.x) < 170) continue;
      trees.push({ x, y, size, kind });
    }
  }
  return trees;
}

const TREE_COLORS = [
  ["#2f8f72", "#1d6a57"],
  ["#25775f", "#175345"],
  ["#3a9a6a", "#216b4a"],
];

export function TreeSymbols() {
  return (
    <defs>
      {TREE_COLORS.map(([light, dark], i) => (
        <symbol key={light} id={`dq-tree-${i}`} viewBox="0 0 60 90">
          <ellipse cx="30" cy="85" rx="20" ry="4.5" fill="#03100f" opacity="0.4" />
          <rect x="26" y="68" width="8" height="17" rx="3" fill="#5a3f2c" />
          <path d="M30 34c10 12 24 26 24 34 0 5-10 7-24 7S6 73 6 68c0-8 14-22 24-34z" fill={dark} />
          <path d="M30 18c9 11 20 23 20 31 0 5-9 7-20 7s-20-2-20-7c0-8 11-20 20-31z" fill={light} />
          <path d="M30 2c7 9 15 19 15 26 0 5-7 6-15 6s-15-1-15-6C15 21 23 11 30 2z" fill={light} />
          <path d="M27 9c-4 6-8 12-8 17 0 2 1 3 3 3 0-7 2-13 5-20zM23 36c-5 5-9 10-9 14 0 2 1 3 3 3 0-6 2-11 6-17z" fill="#fff" opacity="0.22" />
        </symbol>
      ))}
    </defs>
  );
}

/** Its own small element, so the flicker never redraws the forest behind it. */
export function Campfire({ x, y, isLit, isActive = true }: { x: number; y: number; isLit: boolean; isActive?: boolean }) {
  return (
    <span aria-hidden="true" className="absolute block h-0 w-0" style={{ left: x, top: y }}>
      {isLit ? <span className="dq-fireglow" /> : null}
      <svg viewBox="-20 -34 40 44" className="absolute -left-5 -top-[34px] block w-10 max-w-none overflow-visible">
        <path d="M-13 5l26-7M13 5l-26-7" stroke="#7a5236" strokeWidth="6" strokeLinecap="round" />
      </svg>
      {isLit ? (
        <span className={`${isActive ? "dq-flame" : ""} absolute -left-5 -top-[34px] block`}>
          <svg viewBox="-20 -34 40 44" className="block w-10 max-w-none overflow-visible">
            <path d="M0-30c3 9 12 13 12 23a12 10 0 0 1-24 0c0-6 4-8 5-13 2 2 3 4 3 6 3-4 4-9 4-16z" fill="#ff8a2b" />
            <path d="M1-14c1 5 6 6 6 11a6.5 5.5 0 0 1-13 0c0-4 5-5 7-11z" fill="#ffe28a" />
          </svg>
        </span>
      ) : null}
    </span>
  );
}

const PEAKS = [
  { x: -78, w: 92, h: 104, light: "#7f8fbf", dark: "#4a5888" },
  { x: 82, w: 84, h: 88, light: "#7484b4", dark: "#435080" },
  { x: 4, w: 122, h: 150, light: "#93a3d2", dark: "#54639a" },
];

function Mountains() {
  return (
    <g strokeLinejoin="round">
      <ellipse cx="0" cy="6" rx="150" ry="18" fill="#03100f" opacity="0.35" />
      {PEAKS.map(({ x, w, h, light, dark }) => (
        <g key={x} transform={`translate(${x} 6)`}>
          <path d={`M${-w / 2} 0Q${-w / 4} ${-h * 0.35} 0 ${-h}Q${w / 4} ${-h * 0.35} ${w / 2} 0Q0 12 ${-w / 2} 0z`} fill={light} />
          <path d={`M0 ${-h}Q${w / 4} ${-h * 0.35} ${w / 2} 0Q${w / 4} 7 ${w * 0.08} 6Q${-w * 0.06} ${-h * 0.4} 0 ${-h}z`} fill={dark} />
          <path d={`M0 ${-h}Q${-w * 0.1} ${-h * 0.76} ${-w * 0.17} ${-h * 0.62}l${w * 0.1} ${h * 0.05} ${w * 0.07}${-h * 0.06} ${w * 0.08} ${h * 0.09} ${w * 0.09}${-h * 0.08}Q${w * 0.1} ${-h * 0.78} 0 ${-h}z`} fill="#f4f8ff" />
        </g>
      ))}
    </g>
  );
}

const LILIES = [[-70, 18, 13], [-48, 30, 9], [66, -20, 10]];
const REEDS = [[-132, 12], [-120, 24], [118, 26], [130, 12]];

function Lake() {
  return (
    <g>
      <path d="M-142 6C-146-32-96-60-30-62 40-66 132-54 142-8 150 34 92 66 20 66-60 68-138 44-142 6z" fill="#c9b27c" opacity="0.55" />
      <path d="M-130 5C-134-28-88-52-28-54 38-57 121-46 130-7 137 29 84 57 18 57-55 59-126 38-130 5z" fill="#1c6d9c" />
      <path d="M-118 2C-120-26-80-45-26-47 36-49 110-39 118-8 122 20 76 44 18 45-50 46-114 30-118 2z" fill="#2d93c4" />
      <path d="M-84-14c20-10 42-14 62-14M12-30c24-2 44 2 58 8M-40 16c24 6 52 6 74 0M30 30c14 0 26-3 36-8" stroke="#d6f3ff" strokeOpacity="0.55" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      {LILIES.map(([x, y, r]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={r} ry={r * 0.5} fill="#3aa56b" />
          <circle cx={x + 1} cy={y - 3} r={r * 0.3} fill="#ff9fc0" />
        </g>
      ))}
      {/* Jetty and a rowing boat */}
      <path d="M-6 30v44M22 30v44" stroke="#4d2f1a" strokeWidth="6" strokeLinecap="round" />
      <rect x="-9" y="16" width="34" height="58" rx="3" fill="#7a4e2c" />
      {[18, 26, 34, 42, 50, 58, 66].map((y) => (
        <rect key={y} x="-9" y={y} width="34" height="6.5" rx="2" fill={y % 16 === 2 ? "#c8935f" : "#b27c4b"} />
      ))}
      <path d="M-6 18v-10M22 18v-10" stroke="#8a5a36" strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(66 6) rotate(-8)">
        <path d="M-30-6h60c-3 13-13 18-30 18S-27 7-30-6z" fill="url(#dq-c-red)" />
        <path d="M-30-6h60l-3 6h-54z" fill="#7a4e2c" />
        <path d="M-10-3h8M6-3h8" stroke="#d8a873" strokeWidth="4" strokeLinecap="round" />
      </g>
      {REEDS.map(([x, y]) => (
        <g key={x}>
          <path d={`M${x} ${y}v-24M${x + 6} ${y}v-18M${x - 6} ${y}v-15`} stroke="#4fa36c" strokeWidth="3" strokeLinecap="round" />
          <path d={`M${x} ${y - 24}v-9M${x + 6} ${y - 18}v-8`} stroke="#8a5a36" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

/** Trees, trail and base camp. Memoised, because the page around it updates several times a second. */
export const ForestFloor = memo(function ForestFloor({
  count,
  windowWidth,
  walkedKey,
  groundKey,
}: {
  count: number;
  windowWidth: number;
  /** One digit per stop, "1" once it is behind the player. */
  walkedKey: string;
  /** Each camp's ground colour, joined by commas. */
  groundKey: string;
}) {
  const plan = planForest(count, windowWidth);
  const { stops, trail, width, height, lake, mountains } = plan;
  const cabin = stops[stops.length - 1];
  const camps = stops.slice(1, -1);
  const grounds = groundKey.split(",");
  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden="true">
      <TreeSymbols />
      <CampGradients />
      {mountains ? (
        <g transform={`translate(${mountains.x} ${mountains.y})`}>
          <Mountains />
        </g>
      ) : null}
      {lake ? (
        <g transform={`translate(${lake.x} ${lake.y})`}>
          <Lake />
        </g>
      ) : null}
      {/* Bare earth at every stop, then the trail running through it, then each booth's own colour */}
      <g transform={`translate(${stops[0].x} ${stops[0].y + 8})`}>
        <Earth rx={131} ry={45} />
      </g>
      {camps.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <Earth {...CAMP_EARTH} seed={4 + i} isSolved={walkedKey[i + 1] === "1"} />
        </g>
      ))}
      <g transform={`translate(${cabin.x} ${cabin.y + 14})`}>
        <Earth rx={122} ry={30} />
      </g>
      <DirtTrail trail={trail} />
      {camps.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <CampTint color={grounds[i]} seed={3 + i} />
        </g>
      ))}
      {plantTrees(plan).map((t, i) => (
        <use key={i} href={`#dq-tree-${t.kind}`} x={t.x - t.size / 3} y={t.y - t.size} width={(t.size * 2) / 3} height={t.size} />
      ))}
      <g transform={`translate(${stops[0].x} ${stops[0].y})`}>
        <BaseCamp />
      </g>
    </svg>
  );
});
