"use client";

import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

export interface BoothCardProps {
  assignment: PublicAssignmentSummaryDTO;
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

export function BoothCard({ assignment }: BoothCardProps) {
  const isPending = assignment.gradingStatus === "pending_review";
  const isFlagged =
    assignment.flagStatus === "player_flagged" ||
    assignment.flagStatus === "ai_low_confidence";

  if (assignment.isExcludedByRescue) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 opacity-75">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">
            {assignment.courseCode}
          </span>
          <span className="text-xs font-semibold text-slate-600">
            Credited via Rescue
          </span>
        </div>
        <h3 className="mt-2 text-base font-bold text-slate-700">
          {assignment.boothTitle}
        </h3>
      </div>
    );
  }

  return (
    <Link
      href={`/play/questions/${assignment.assignmentId}`}
      className={`block rounded-2xl border p-4 shadow-xs transition-colors active:bg-slate-50 ${
        assignment.isSolved
          ? "border-emerald-300 bg-emerald-50/40 hover:border-emerald-400"
          : "border-slate-200 bg-white hover:border-indigo-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-800">
              {assignment.courseCode}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {getQuestionTypeLabel(assignment.questionType)}
            </span>
            {assignment.usedAiHint ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                <Sparkles className="h-3 w-3" />
                AI Hint
              </span>
            ) : null}
          </div>

          <h3 className="mt-2 text-base font-bold leading-snug text-slate-950">
            {assignment.boothTitle}
          </h3>

          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{assignment.locationHint}</span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-between gap-2">
          <span
            className={`text-sm font-extrabold tabular-nums ${
              assignment.isSolved ? "text-emerald-700" : "text-slate-700"
            }`}
          >
            {assignment.bestPointsAwarded}/{assignment.maxPoints}
          </span>

          <div className="flex items-center gap-1">
            {assignment.isSolved ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Solved
              </span>
            ) : isPending ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                <Clock className="h-3.5 w-3.5" />
                Reviewing
              </span>
            ) : isFlagged ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                <Flag className="h-3.5 w-3.5" />
                Flagged
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-indigo-700">
                Open
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
