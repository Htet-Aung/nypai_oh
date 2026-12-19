"use client";

import Link from "next/link";
import { Compass, MapPin, Sparkles } from "lucide-react";
import { PassportStamp } from "@/components/player/PassportChrome";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

export interface BoothCardProps {
  assignment: PublicAssignmentSummaryDTO;
  pageNumber?: number;
  highlightPrimary?: boolean;
}

function getQuestionTypeLabel(type: string): string {
  switch (type) {
    case "open_text":
      return "Open Response";
    case "short_text":
      return "Short Answer";
    case "mcq":
      return "Multiple Choice";
    case "drag_match":
      return "Match Pairs";
    case "drag_order":
      return "Order Steps";
    default:
      return "Challenge";
  }
}

export function BoothCard({
  assignment,
  pageNumber,
  highlightPrimary = false,
}: BoothCardProps) {
  const isPending = assignment.gradingStatus === "pending_review";
  const isFlagged =
    assignment.flagStatus === "player_flagged" ||
    assignment.flagStatus === "ai_low_confidence";

  const pageLabel =
    pageNumber !== undefined
      ? `VISA PAGE ${String(pageNumber).padStart(2, "0")} / BOOTH ${assignment.courseCode}`
      : `VISA BOOTH ${assignment.courseCode}`;

  if (assignment.isExcludedByRescue) {
    return (
      <div className="rounded-xl border border-[#cfc5b4] bg-[#f3ece0]/85 p-4 opacity-85">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="font-passport-mono inline-block rounded border border-[#c8bdaa] bg-[#fdfbf7] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#564843]">
              {pageLabel}
            </span>
            <h3 className="mt-2 text-base font-extrabold text-[#564843]">
              {assignment.boothTitle}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#7a6a63]">
              Previously cleared and credited via Admin Rescue
            </p>
          </div>
          <PassportStamp courseCode={assignment.courseCode} status="excluded" />
        </div>
      </div>
    );
  }

  const stampStatus = assignment.isSolved
    ? "solved"
    : isPending
      ? "pending"
      : isFlagged
        ? "flagged"
        : "unsolved";

  return (
    <Link
      href={`/play/questions/${assignment.assignmentId}`}
      className={`block rounded-xl border bg-[#fdfbf7]/95 p-4 shadow-xs transition-colors active:bg-[#f6f0e5] ${
        assignment.isSolved
          ? "border-[#b8c9bf] hover:border-[#0f766e]"
          : highlightPrimary
            ? "border-[#d4a843] ring-1 ring-[#d4a843]/40 hover:border-[#6b1426]"
            : "border-[#c8bdaa] hover:border-[#6b1426]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-passport-mono rounded border border-[#c8bdaa] bg-[#f3ece0] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#564843]">
              {pageLabel}
            </span>
            <span className="rounded bg-[#efe7d8] px-2 py-0.5 text-[11px] font-semibold text-[#564843]">
              {getQuestionTypeLabel(assignment.questionType)}
            </span>
            {assignment.usedAiHint ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#fef3c7] px-2 py-0.5 text-[11px] font-bold text-[#92400e]">
                <Sparkles className="h-3 w-3" />
                AI Hint
              </span>
            ) : null}
          </div>

          <h3 className="mt-2 text-lg font-extrabold leading-snug text-[#1c1514]">
            {assignment.courseCode} {assignment.boothTitle}
          </h3>

          <p className="font-passport-mono mt-1 text-xs font-bold tracking-wide text-[#6b1426] uppercase">
            {assignment.isSolved
              ? `BOOTH STAMPED · +${assignment.bestPointsAwarded} PTS`
              : isPending
                ? "SUBMITTED · AWAITING FACILITATOR"
                : "ACTIVE QUEST · TAP TO REVEAL CLUE"}
          </p>

          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#564843]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8a6414]" />
            <span className="truncate">{assignment.locationHint}</span>
          </p>
        </div>

        <PassportStamp
          courseCode={assignment.courseCode}
          status={stampStatus}
          points={assignment.bestPointsAwarded}
        />
      </div>

      {!assignment.isSolved && highlightPrimary ? (
        <div className="passport-btn-primary mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-extrabold tracking-wider uppercase">
          <Compass className="h-4 w-4 shrink-0" />
          <span>OPEN {assignment.courseCode} CLUE</span>
        </div>
      ) : null}
    </Link>
  );
}
