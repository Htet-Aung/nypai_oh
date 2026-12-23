"use client";

import type { CSSProperties } from "react";
import { Check, Flag, Hourglass, MapPin, RotateCcw, Sparkles, Swords, X } from "lucide-react";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { QuestLink } from "@/components/quest/QuestNav";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

export function getQuestionTypeLabel(type: string): string {
  switch (type) {
    case "open_text":
      return "Write it";
    case "short_text":
      return "Secret word";
    case "mcq":
      return "Pick one";
    case "drag_match":
      return "Match up";
    case "drag_order":
      return "Put in order";
    default:
      return "Challenge";
  }
}

export type BoothStatus = "solved" | "pending" | "flagged" | "excluded" | "retry" | "failed" | "open";

export function getBoothStatus(a: PublicAssignmentSummaryDTO): BoothStatus {
  if (a.isExcludedByRescue) return "excluded";
  if (a.isSolved) return "solved";
  if (a.gradingStatus === "pending_review") return "pending";
  if (a.flagStatus === "player_flagged" || a.flagStatus === "ai_low_confidence") return "flagged";
  if (a.attemptsLeft === 0) return "failed";
  if (a.attemptCount > 0) return "retry";
  return "open";
}

/** Still something for the player to do here (not cleared, credited, out of tries or with staff). */
export function isBoothPlayable(a: PublicAssignmentSummaryDTO): boolean {
  return !a.isSolved && !a.isExcludedByRescue && a.attemptsLeft !== 0 && a.gradingStatus !== "pending_review";
}

/* ---------- Featured "Next stop" card ---------- */

export function NextStopCard({ assignment, index }: { assignment: PublicAssignmentSummaryDTO; index: number }) {
  const theme = getBoothTheme(assignment.courseCode);
  return (
    <QuestLink
      href={`/play/questions/${assignment.assignmentId}`}
      kind="dive"
      className="clay glow-gold group block overflow-hidden p-5"
      aria-label={`Next stop: ${assignment.courseCode} ${assignment.boothTitle}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full blur-2xl"
        style={{ background: theme.glow }}
      />
      <div className="relative flex items-start gap-4">
        <div className="dq-float -ml-1 shrink-0" style={{ "--fd": "4s", "--r": "-4deg" } as CSSProperties}>
          <ClayIcon name={theme.icon} size={88} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#3a2300]">
              Next stop
            </span>
            <span className="pill">Stop {index + 1}</span>
          </div>
          <h3 className="mt-2 text-xl font-semibold leading-tight text-ink">
            <span style={{ color: theme.accent }}>{assignment.courseCode}</span> {assignment.boothTitle}
          </h3>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-bold text-ink-soft">
            <MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
            <span>{assignment.locationHint}</span>
          </p>
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-3">
        <span className="pill">
          <Swords className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
          {getQuestionTypeLabel(assignment.questionType)} · {assignment.maxPoints} pts
        </span>
        <span className="btn3d btn3d-gold btn3d-sm btn-shine px-5 text-base">Go!</span>
      </div>
    </QuestLink>
  );
}

/* ---------- Quest map node ---------- */

function StatusBadge({ status, points }: { status: BoothStatus; points: number }) {
  if (status === "solved") {
    return (
      <span className="dq-stamp absolute -right-2 -top-2 z-10 flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-full border-2 border-night-900 bg-mint px-1.5 text-[11px] font-extrabold text-[#032a1b] shadow-[0_4px_10px_-2px_rgba(0,0,0,0.6)]" style={{ "--rot": "8deg" } as CSSProperties}>
        <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />
        {points}
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="absolute -right-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-night-900 bg-amber text-[#3a2300] shadow-[0_4px_10px_-2px_rgba(0,0,0,0.6)]">
        <Hourglass className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (status === "flagged") {
    return (
      <span className="absolute -right-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-night-900 bg-coral text-white shadow-[0_4px_10px_-2px_rgba(0,0,0,0.6)]">
        <Flag className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (status === "retry" || status === "failed") {
    const Icon = status === "retry" ? RotateCcw : X;
    return (
      <span className="absolute -right-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-night-900 bg-coral text-white shadow-[0_4px_10px_-2px_rgba(0,0,0,0.6)]">
        <Icon className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return null;
}

export function QuestMapNode({
  assignment,
  index,
  isNext,
  style,
}: {
  assignment: PublicAssignmentSummaryDTO;
  index: number;
  isNext: boolean;
  style?: CSSProperties;
}) {
  const theme = getBoothTheme(assignment.courseCode);
  const status = getBoothStatus(assignment);
  const statusText =
    status === "solved"
      ? `Cleared, ${assignment.bestPointsAwarded} points`
      : status === "pending"
        ? "Waiting for a staff check"
        : status === "flagged"
          ? "Flagged for review"
          : status === "excluded"
            ? "Already credited"
            : status === "retry"
              ? "Not cleared yet, try again"
              : status === "failed"
                ? "Not cleared, no tries left"
                : "Not done yet";

  const tile = (
    <>
      <span
        className={`clay-tile relative grid h-[86px] w-[86px] place-items-center ${
          status === "solved" ? "glow-mint" : isNext ? "glow-gold" : ""
        } ${status === "excluded" ? "opacity-55 grayscale" : ""}`}
      >
        <StatusBadge status={status} points={assignment.bestPointsAwarded} />
        {assignment.usedAiHint ? (
          <span className="absolute -bottom-1.5 -left-1.5 z-10 grid h-6 w-6 place-items-center rounded-full border-2 border-night-900 bg-royal" title="AI hint used">
            <Sparkles className="h-3 w-3 text-white" aria-hidden="true" />
          </span>
        ) : null}
        <span className={isNext ? "dq-float" : ""} style={{ "--fd": "3.2s" } as CSSProperties}>
          <ClayIcon name={theme.icon} size={60} />
        </span>
      </span>
      <span className="mt-1.5 block w-full text-center leading-tight">
        <span className="dq-num block text-sm font-bold" style={{ color: theme.accent }}>
          {assignment.courseCode}
        </span>
        <span className="block text-[11px] font-extrabold text-ink-soft">{theme.tagline}</span>
        {status === "retry" || status === "failed" ? (
          <span className="block text-[11px] font-extrabold text-coral">
            {status === "retry" ? "Try again" : "No tries left"}
          </span>
        ) : null}
        <span
          title={assignment.locationHint}
          className="mt-0.5 flex items-center justify-center gap-0.5 text-[10px] font-bold text-ink-muted"
        >
          <MapPin className="h-2.5 w-2.5 shrink-0 text-coral" aria-hidden="true" />
          <span className="truncate">{assignment.locationHint}</span>
        </span>
      </span>
    </>
  );

  if (status === "excluded") {
    return (
      <div className="absolute flex w-[136px] -translate-x-1/2 flex-col items-center" style={style} aria-label={`Stop ${index + 1}: ${assignment.courseCode}, ${statusText}`}>
        {tile}
      </div>
    );
  }

  return (
    <QuestLink
      href={`/play/questions/${assignment.assignmentId}`}
      kind="dive"
      className="group absolute flex w-[136px] -translate-x-1/2 flex-col items-center rounded-3xl transition-transform active:scale-95"
      style={style}
      aria-label={`Stop ${index + 1}: ${assignment.courseCode} ${assignment.boothTitle}, ${statusText}`}
    >
      {tile}
    </QuestLink>
  );
}

/* ---------- List view card ---------- */

export function BoothListItem({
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

  const badge = (() => {
    switch (status) {
      case "solved":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-xs font-extrabold text-[#032a1b]">
            <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />+{assignment.bestPointsAwarded}
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber px-2.5 py-1 text-xs font-extrabold text-[#3a2300]">
            <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
            Pending
          </span>
        );
      case "flagged":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-coral px-2.5 py-1 text-xs font-extrabold text-white">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Flagged
          </span>
        );
      case "excluded":
        return (
          <span className="pill shrink-0 text-ink-muted">Credited</span>
        );
      case "retry":
      case "failed":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-coral px-2.5 py-1 text-xs font-extrabold text-white">
            {status === "retry" ? "Try again" : "No tries left"}
          </span>
        );
      default:
        return isNext ? (
          <span className="btn3d btn3d-gold btn3d-sm shrink-0 px-3.5 text-sm">Go</span>
        ) : (
          <span className="pill shrink-0 text-ink-soft">Open</span>
        );
    }
  })();

  const body = (
    <>
      <span className={`shrink-0 ${status === "excluded" ? "opacity-55 grayscale" : ""}`}>
        <ClayIcon name={theme.icon} size={52} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="dq-num text-xs font-bold" style={{ color: theme.accent }}>
            #{index + 1} · {assignment.courseCode}
          </span>
          {assignment.usedAiHint ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-royal/90 px-2 py-0.5 text-[10px] font-extrabold text-white">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              Hint
            </span>
          ) : null}
        </div>
        <h3 className="mt-0.5 text-base font-semibold leading-snug text-ink">
          {assignment.boothTitle}
        </h3>
        <p className="mt-1 flex items-start gap-1 text-xs font-bold text-ink-soft">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
          <span>{assignment.locationHint}</span>
        </p>
        <p className="mt-1 text-[11px] font-bold text-ink-muted">
          {getQuestionTypeLabel(assignment.questionType)} · {assignment.maxPoints} pts
        </p>
      </div>
      <div className="self-center">{badge}</div>
    </>
  );

  const cardClass = `clay-tile flex min-h-20 w-full items-start gap-3.5 p-3.5 text-left ${
    status === "solved" ? "glow-mint" : isNext ? "glow-gold" : ""
  } ${status === "excluded" ? "opacity-65" : "transition-transform active:scale-[0.98]"}`;

  if (status === "excluded") {
    return (
      <div className={cardClass} aria-label={`Stop ${index + 1}: ${assignment.courseCode}, Already credited`}>
        {body}
      </div>
    );
  }

  return (
    <QuestLink
      href={`/play/questions/${assignment.assignmentId}`}
      kind="dive"
      className={cardClass}
      aria-label={`Stop ${index + 1}: ${assignment.courseCode} ${assignment.boothTitle}, ${assignment.locationHint}`}
    >
      {body}
    </QuestLink>
  );
}

/** Winding path layout: x positions (% of width) for each node, repeating. */
const PATH_X = [26, 74, 50, 22, 72, 48];
export const MAP_ROW_HEIGHT = 148;

export function questMapPoints(count: number): Array<{ x: number; y: number }> {
  return Array.from({ length: count }, (_, i) => ({
    x: PATH_X[i % PATH_X.length],
    y: i * MAP_ROW_HEIGHT + 50,
  }));
}
