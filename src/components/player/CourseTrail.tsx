"use client";

import { memo } from "react";
import { Check, ExternalLink } from "lucide-react";
import { CampGround, getGroundColor } from "@/components/player/CampArt";
import { CampCharacter, useOnScreen } from "@/components/player/CampCharacter";
import { Campfire } from "@/components/player/ForestScenery";
import { CampScene, ListGround, LIST_TOP } from "@/components/player/ListGround";
import { getBoothTheme } from "@/components/quest/ClayIcons";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

/* The courses behind the camps, shown as the trail the player just walked. */

const ROW_HEIGHT = 156;

function CourseRow({ course }: { course: PublicAssignmentSummaryDTO }) {
  const theme = getBoothTheme(course.courseCode);
  const { ref, isOnScreen } = useOnScreen<HTMLSpanElement>();
  // Cleared camps are the lively ones: fire lit, character moving.
  const isLively = course.isSolved && isOnScreen;
  const className = "relative flex w-full items-center gap-1 pr-3";
  const body = (
    <>
      <CampScene width={226} rowHeight={ROW_HEIGHT}>
        <span ref={ref} aria-hidden="true" className="relative mt-4 block h-[166px]">
          <CampGround courseCode={course.courseCode} accent={theme.accent} isMirrored={false} />
          <Campfire x={196} y={122} isLit={course.isSolved} isActive={isLively} />
          <span className="absolute left-1/2 top-0 -ml-[62px]">
            <CampCharacter name={theme.icon} isActive={isLively} />
          </span>
        </span>
      </CampScene>
      <span className="relative block min-w-0 flex-1 rounded-[22px] bg-[#06141a]/90 p-2 text-left shadow-[0_10px_24px_-10px_rgba(0,0,0,0.8)]">
        <span className="block px-1.5 pb-2 pt-0.5">
          <span className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: theme.accent }}>
              {theme.badge}
            </span>
            {course.jaeRange ? (
              <span className="dq-num truncate text-[11px] font-bold text-ink-soft">
                Cut-off {course.jaeRange.replace(/ points$/, "")}
              </span>
            ) : null}
            {course.isSolved ? (
              <span className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint text-[#032a1b]">
                <Check className="h-3.5 w-3.5" strokeWidth={3.5} role="img" aria-label="Cleared" />
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 line-clamp-3 text-[13px] font-bold leading-snug text-ink">{course.courseName}</span>
        </span>
        {course.courseUrl ? (
          <span className="flex items-center justify-center gap-1.5 rounded-full bg-gold py-2 text-sm font-extrabold text-[#3a2300]">
            Learn more <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <li style={{ height: ROW_HEIGHT }} className="flex">
      {course.courseUrl ? (
        <a href={course.courseUrl} target="_blank" rel="noopener noreferrer" className={`${className} rounded-3xl`}>
          {body}
        </a>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

export const CourseTrail = memo(function CourseTrail({ assignments }: { assignments: PublicAssignmentSummaryDTO[] }) {
  const courses = [...new Map(assignments.map((a) => [a.courseCode, a])).values()];
  return (
    <div className="dq-forest relative overflow-hidden rounded-[28px]" style={{ paddingTop: LIST_TOP, paddingBottom: 14 }}>
      <ListGround
        solvedKey={courses.map((c) => (c.isSolved ? 1 : 0)).join("")}
        groundKey={courses.map((c) => getGroundColor(c.courseCode)).join()}
        rowHeight={ROW_HEIGHT}
      />
      <ol className="relative">
        {courses.map((course) => (
          <CourseRow key={course.courseCode} course={course} />
        ))}
      </ol>
      <div aria-hidden="true" className="dq-forest-edge pointer-events-none absolute inset-0 rounded-[28px]" />
    </div>
  );
});
