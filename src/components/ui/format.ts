import type { BadgeColor } from "@/types/api";

export function formatCountdownMs(ms: number): string {
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationMinutesLabel(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins} min`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function formatClockTime(epochMs: number | null | undefined): string {
  if (!epochMs) return "TBA";
  try {
    return new Intl.DateTimeFormat("en-SG", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
}

export function formatClockTimeWithSeconds(epochMs: number): string {
  try {
    return new Intl.DateTimeFormat("en-SG", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  }
}

export function getTierBadgeClasses(color: BadgeColor): string {
  switch (color) {
    case "gold":
      return "bg-amber-100 text-amber-900 border-amber-300";
    case "silver":
      return "bg-slate-200 text-slate-900 border-slate-300";
    case "bronze":
      return "bg-orange-100 text-orange-900 border-orange-300";
    case "emerald":
      return "bg-emerald-100 text-emerald-900 border-emerald-300";
    case "slate":
    default:
      return "bg-slate-100 text-slate-800 border-slate-200";
  }
}
