"use client";

import { memo, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { getBoothStatus } from "@/components/player/BoothCard";
import { Cabin } from "@/components/player/Cabin";
import { CampGradients, CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCard, getCampLabel, ReturnSign } from "@/components/player/CampCard";
import { CampCharacter } from "@/components/player/CampCharacter";
import { CAMP_EARTH, CampTint, Earth } from "@/components/player/CampFloor";
import { DirtTrail } from "@/components/player/DirtTrail";
import { Campfire } from "@/components/player/ForestScenery";
import type { Trail } from "@/components/player/forest-trail";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { getLastBoothId, QuestLink } from "@/components/quest/QuestNav";
import { formatClockTime } from "@/components/ui/format";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

/* The quest map folded into a list: the same forest and trail, one small camp per row. */

const ROW_HEIGHT = 132;
const TOP = 14;
/** The camps are the map's own, drawn smaller. */
const SCALE = 0.53;
/** Wide enough for a whole camp, ground included. */
const SCENE_WIDTH = 144;
/** Lowers the camps to sit level with their cards. */
const SCENE_DROP = 11;

/* The ground is drawn at the map's own size and then shrunk along with the camps. */
const ROW_STEP = ROW_HEIGHT / SCALE;
const MIDDLE_X = SCENE_WIDTH / 2 / SCALE;
const FIRST_CAMP_Y = (TOP + SCENE_DROP) / SCALE + 134;
const YARD_Y = (TOP + SCENE_DROP) / SCALE + 196;

/** The path down the list, swinging from side to side between camps and ending at the cabin door. */
function getListTrail(campCount: number): Trail {
  const start = FIRST_CAMP_Y - ROW_STEP;
  const end = YARD_Y + campCount * ROW_STEP;
  const distances = Array.from({ length: Math.ceil((end - start) / 6) + 1 }, (_, i) => i * 6);
  return {
    points: distances.map((d) => ({ x: MIDDLE_X + Math.sin((d / ROW_STEP) * Math.PI) * 24, y: start + d })),
    distances,
    stopDistances: [...Array.from({ length: campCount }, (_, i) => (i + 1) * ROW_STEP), distances[distances.length - 1]],
  };
}

/** One piece of ground for the whole list, layered the same way as the map's forest floor. */
const ListGround = memo(function ListGround({ solvedKey, groundKey }: { solvedKey: string; groundKey: string }) {
  const grounds = groundKey.split(",");
  const campY = (i: number) => FIRST_CAMP_Y + i * ROW_STEP;
  return (
    <svg
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
      width={SCENE_WIDTH}
      height={TOP + (grounds.length + 1) * ROW_HEIGHT}
      aria-hidden="true"
    >
      <CampGradients />
      <g transform={`scale(${SCALE})`}>
        {grounds.map((_, i) => (
          <g key={i} transform={`translate(${MIDDLE_X} ${campY(i)})`}>
            <Earth {...CAMP_EARTH} seed={4 + i} isSolved={solvedKey[i] === "1"} />
          </g>
        ))}
        <g transform={`translate(${MIDDLE_X} ${YARD_Y + grounds.length * ROW_STEP})`}>
          <Earth rx={118} ry={28} />
        </g>
        <DirtTrail trail={getListTrail(grounds.length)} />
        {grounds.map((color, i) => (
          <g key={i} transform={`translate(${MIDDLE_X} ${campY(i)})`}>
            <CampTint color={color} seed={3 + i} />
          </g>
        ))}
      </g>
    </svg>
  );
});

function Scene({ width, children }: { width: number; children: ReactNode }) {
  return (
    <span className="relative block h-full shrink-0" style={{ width: SCENE_WIDTH }}>
      <span
        className="absolute left-1/2 block origin-top"
        style={{ top: SCENE_DROP, width, marginLeft: -width / 2, transform: `scale(${SCALE})` }}
      >
        {children}
      </span>
    </span>
  );
}

function Row({
  assignment,
  index,
  isNext,
}: {
  assignment: PublicAssignmentSummaryDTO;
  index: number;
  isNext: boolean;
}) {
  const theme = getBoothTheme(assignment.courseCode);
  const status = getBoothStatus(assignment);
  const isSolved = status === "solved";
  const label = getCampLabel(assignment, index, isNext);
  const className = "relative flex items-center gap-1 pr-3";
  const body = (
    <>
      <Scene width={226}>
        <span className="relative mt-4 block h-[166px]">
          <CampGround courseCode={assignment.courseCode} accent={theme.accent} isMirrored={false} />
          <Campfire x={196} y={122} isLit={isSolved || isNext} isActive={isNext} />
          {isNext ? <span aria-hidden="true" className="dq-spotlight" /> : null}
          <span className={`absolute left-1/2 top-0 -ml-[62px] ${status === "excluded" ? "opacity-60 grayscale" : ""}`}>
            <CampCharacter name={theme.icon} isActive={isNext} />
          </span>
          {isNext ? (
            <span aria-hidden="true" className="absolute left-1 top-[74px]">
              <ClayIcon name="owl" size={64} />
            </span>
          ) : null}
        </span>
      </Scene>
      <CampCard assignment={assignment} isShort className="min-w-0 flex-1" />
    </>
  );
  return (
    <li style={{ height: ROW_HEIGHT }} className="flex">
      {status === "excluded" ? (
        <div className={`${className} w-full`} role="group" aria-label={label}>{body}</div>
      ) : (
        <QuestLink href={`/play/questions/${assignment.assignmentId}`} kind="fade" className={`${className} w-full rounded-3xl`} aria-label={label}>
          {body}
        </QuestLink>
      )}
    </li>
  );
}

export const QuestTrailList = memo(function QuestTrailList({
  assignments,
  nextIdx,
  isAllDone,
  returnRoomLocation,
  returnByAt,
}: {
  assignments: PublicAssignmentSummaryDTO[];
  nextIdx: number;
  isAllDone: boolean;
  returnRoomLocation: string;
  returnByAt: number | null;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const rowCount = assignments.length + 1;
  const solvedKey = assignments.map((a) => (a.isSolved ? 1 : 0)).join("");
  const groundKey = assignments.map((a) => getGroundColor(a.courseCode)).join();

  // Open at the booth the player just left, or else at the next stop.
  const [lastRow] = useState(() => assignments.findIndex((a) => a.assignmentId === getLastBoothId()));
  const focusRow = lastRow >= 0 ? lastRow : nextIdx >= 0 ? nextIdx : isAllDone ? rowCount : 0;
  useLayoutEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = Math.max(0, (focusRow - 1) * ROW_HEIGHT);
  }, [focusRow]);

  return (
    <div className="absolute inset-0 rounded-[28px]">
      <div ref={boxRef} className="dq-forest-box absolute inset-0 overflow-y-auto overflow-x-hidden rounded-[28px]">
        <div className="dq-forest relative min-h-full overflow-hidden" style={{ paddingTop: TOP, paddingBottom: 22 }}>
          <ListGround solvedKey={solvedKey} groundKey={groundKey} />
          <ol className="relative">
            {assignments.map((assignment, i) => (
              <Row key={assignment.assignmentId} assignment={assignment} index={i} isNext={i === nextIdx} />
            ))}
            <li className="relative flex items-center gap-1 pr-3" style={{ height: ROW_HEIGHT + 6 }}>
              <Scene width={240}>
                <Cabin isDoorOpen={isAllDone} />
              </Scene>
              <ReturnSign location={returnRoomLocation} backBy={formatClockTime(returnByAt)} className="min-w-0 flex-1 px-2" />
            </li>
          </ol>
        </div>
      </div>
      <div aria-hidden="true" className="dq-forest-edge pointer-events-none absolute inset-0 z-10 rounded-[28px]" />
    </div>
  );
});
