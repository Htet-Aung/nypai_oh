"use client";

import { memo, useState, type MouseEvent } from "react";
import { getBoothStatus } from "@/components/player/BoothCard";
import { Cabin } from "@/components/player/Cabin";
import { CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCard, getCampLabel, ReturnSign } from "@/components/player/CampCard";
import { CampCharacter } from "@/components/player/CampCharacter";
import { getMiddle, openCamp } from "@/components/player/camp-greeting";
import { Campfire } from "@/components/player/ForestScenery";
import { CampScene, ListGround, LIST_TOP } from "@/components/player/ListGround";
import { getBoothTheme } from "@/components/quest/ClayIcons";
import { ListOwl } from "@/components/player/ListOwl";
import { getLastBoothId, QuestLink, useQuestNav } from "@/components/quest/QuestNav";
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
  const href = `/play/questions/${assignment.assignmentId}`;
  const nav = useQuestNav();
  const handleVisit = (event: MouseEvent<HTMLAnchorElement>) => {
    if (openCamp(event, theme)) nav(href, "dive", { origin: getMiddle(event.currentTarget) });
  };
  const body = (
    <>
      <CampScene width={226} rowHeight={ROW_HEIGHT}>
        <span className="relative mt-4 block h-[166px]">
          <CampGround courseCode={assignment.courseCode} accent={theme.accent} isMirrored={false} />
          <Campfire x={196} y={122} isLit={isSolved || isNext} isActive={isNext} />
          {isNext ? <span aria-hidden="true" className="dq-spotlight" /> : null}
          <span data-camp-character data-booth-node={assignment.assignmentId} className={`absolute left-1/2 top-0 -ml-[62px] ${status === "excluded" ? "opacity-60 grayscale" : ""}`}>
            <CampCharacter name={theme.icon} isActive />
          </span>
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
        <QuestLink href={href} kind="dive" onClick={handleVisit} className={`${className} w-full rounded-3xl`} aria-label={label}>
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
  isShown,
  isWaiting,
}: {
  assignments: PublicAssignmentSummaryDTO[];
  nextIdx: number;
  isAllDone: boolean;
  returnRoomLocation: string;
  returnByAt: number | null;
  /** False while the map is open instead */
  isShown: boolean;
  /** Something covers the list, such as a cup upgrade. */
  isWaiting: boolean;
}) {
  const solvedKey = assignments.map((a) => (a.isSolved ? 1 : 0)).join("");
  const groundKey = assignments.map((a) => getGroundColor(a.courseCode)).join();

  // The next booth, the cabin once all are cleared, or the last camp.
  const homeRow = nextIdx >= 0 ? nextIdx : isAllDone ? assignments.length : assignments.length - 1;
  // The owl waits at the booth the player just left.
  const [lastRow] = useState(() => assignments.findIndex((a) => a.assignmentId === getLastBoothId()));

  return (
    // As large as the glass, so what is behind its edge is the list itself.
    <div className="absolute -inset-1.5">
      <div className="dq-forest-box absolute inset-0 overflow-y-auto overflow-x-hidden rounded-[34px]">
        <div className="dq-forest relative min-h-full overflow-hidden p-1.5">
          <div className="relative" style={{ paddingTop: LIST_TOP, paddingBottom: 22 }}>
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
            <ListOwl
              rowHeight={ROW_HEIGHT}
              campCount={assignments.length}
              startRow={lastRow >= 0 ? lastRow : homeRow}
              homeRow={homeRow}
              isShown={isShown}
              isWaiting={isWaiting}
            />
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="dq-forest-edge pointer-events-none absolute inset-0 z-10 rounded-[34px]" />
      <div aria-hidden="true" className="dq-list-glass" />
    </div>
  );
});
