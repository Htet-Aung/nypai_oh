"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";
import { getBoothStatus } from "@/components/player/BoothCard";
import { Cabin } from "@/components/player/Cabin";
import { CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCard, getCampLabel, ReturnSign } from "@/components/player/CampCard";
import { CampCharacter } from "@/components/player/CampCharacter";
import { Campfire } from "@/components/player/ForestScenery";
import { CampScene, ListGround, LIST_TOP } from "@/components/player/ListGround";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { getLastBoothId, QuestLink } from "@/components/quest/QuestNav";
import { formatClockTime } from "@/components/ui/format";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

/* The quest map folded into a list: the same forest and trail, one small camp per row. */

const ROW_HEIGHT = 132;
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
      <CampScene width={226} rowHeight={ROW_HEIGHT}>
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
      </CampScene>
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
        <div className="dq-forest relative min-h-full overflow-hidden" style={{ paddingTop: LIST_TOP, paddingBottom: 22 }}>
          <ListGround solvedKey={solvedKey} groundKey={groundKey} rowHeight={ROW_HEIGHT} hasYard />
          <ol className="relative">
            {assignments.map((assignment, i) => (
              <Row key={assignment.assignmentId} assignment={assignment} index={i} isNext={i === nextIdx} />
            ))}
            <li className="relative flex items-center gap-1 pr-3" style={{ height: ROW_HEIGHT + 6 }}>
              <CampScene width={240} rowHeight={ROW_HEIGHT}>
                <Cabin isDoorOpen={isAllDone} />
              </CampScene>
              <ReturnSign location={returnRoomLocation} backBy={formatClockTime(returnByAt)} className="min-w-0 flex-1 px-2" />
            </li>
          </ol>
        </div>
      </div>
      <div aria-hidden="true" className="dq-forest-edge pointer-events-none absolute inset-0 z-10 rounded-[28px]" />
    </div>
  );
});
