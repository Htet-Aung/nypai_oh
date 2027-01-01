import { MapPin } from "lucide-react";
import { getBoothStatus, type BoothStatus } from "@/components/player/BoothCard";
import { getBoothTheme } from "@/components/quest/ClayIcons";
import type { PublicAssignmentSummaryDTO } from "@/types/api";

const STATUS_TEXT: Record<BoothStatus, string> = {
  solved: "Cleared",
  pending: "With staff",
  flagged: "Flagged",
  excluded: "Credited",
  retry: "Try again",
  failed: "No tries left",
  open: "Explore",
};
const STATUS_CLASS: Record<BoothStatus, string> = {
  solved: "bg-mint text-[#032a1b]",
  pending: "bg-amber text-[#3a2300]",
  flagged: "bg-coral text-[#2b0008]",
  excluded: "bg-night-600 text-ink",
  retry: "bg-coral text-[#2b0008]",
  failed: "bg-night-600 text-ink",
  open: "bg-gold text-[#3a2300]",
};

function getStatusText(assignment: PublicAssignmentSummaryDTO): string {
  const status = getBoothStatus(assignment);
  return status === "solved" ? `Cleared · ${assignment.bestPointsAwarded} pts` : STATUS_TEXT[status];
}

export function getCampLabel(assignment: PublicAssignmentSummaryDTO, index: number, isNext: boolean): string {
  const status = getBoothStatus(assignment) === "open" ? "not done yet" : getStatusText(assignment);
  const theme = getBoothTheme(assignment.courseCode);
  return `Stop ${index + 1}: ${theme.badge} — ${assignment.boothTitle}, ${assignment.locationHint}, ${status}${
    isNext ? ", next stop" : ""
  }`;
}

/** The sign at each camp: which booth, where it is, and how it went. */
export function CampCard({
  assignment,
  isShort = false,
  isCelebrating = false,
  className = "",
}: {
  assignment: PublicAssignmentSummaryDTO;
  /** Only the first part of the location, on one line. */
  isShort?: boolean;
  isCelebrating?: boolean;
  className?: string;
}) {
  const theme = getBoothTheme(assignment.courseCode);
  const place = isShort ? assignment.locationHint.split("—")[0].trim() : assignment.locationHint;
  return (
    <span
      className={`block rounded-[22px] bg-[#06141a]/90 p-2 text-left shadow-[0_10px_24px_-10px_rgba(0,0,0,0.8)] ${className}`}
    >
      <span className="block px-1.5 pb-2 pt-0.5">
        <span className="flex items-baseline gap-1.5">
          <span className="shrink-0 text-xs font-extrabold uppercase tracking-wide" style={{ color: theme.accent }}>
            {theme.badge}
          </span>
          <span className="truncate font-display text-base font-semibold text-ink">{theme.tagline}</span>
        </span>
        <span className="mt-0.5 flex items-start gap-1 text-xs font-bold leading-snug text-ink-soft">
          <MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
          <span className={isShort ? "truncate" : ""}>{place}</span>
        </span>
      </span>
      <span
        className={`${isCelebrating ? "dq-stamp" : ""} block rounded-full py-2 text-center text-sm font-extrabold ${STATUS_CLASS[getBoothStatus(assignment)]}`}
      >
        {getStatusText(assignment)}
      </span>
    </span>
  );
}

/** Wooden sign with the room everyone returns to. */
export function ReturnSign({
  location,
  backBy,
  className = "",
}: {
  location: string;
  backBy: string;
  className?: string;
}) {
  // "SIT Block L, Level 3 — Auditorium L301" reads best with the room first.
  const parts = location.split("—").map((part) => part.trim());
  const room = parts.pop();
  return (
    <div className={`dq-sign py-2.5 text-center ${className}`}>
      <p className="font-display text-xl font-bold leading-tight">{room}</p>
      {parts.length > 0 ? <p className="text-[13px] font-extrabold leading-snug">{parts.join(", ")}</p> : null}
      <p className="mt-0.5 text-[15px] font-extrabold">Back by {backBy}</p>
    </div>
  );
}
