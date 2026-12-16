import {
  AlertTriangle,
  Award,
  Bot,
  CheckCircle2,
  Clock,
  FileEdit,
  Flag,
  HelpCircle,
  Lock,
  PauseCircle,
  PlayCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { BadgeColor, PlayerRunStatus, SessionStatus } from "@/types/api";

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  const styles: Record<
    SessionStatus,
    { cls: string; label: string; Icon: typeof Clock }
  > = {
    draft: {
      cls: "border-slate-300 bg-slate-100 text-slate-700",
      label: "Draft",
      Icon: FileEdit,
    },
    active: {
      cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
      label: "Live Active",
      Icon: Sparkles,
    },
    ended: {
      cls: "border-rose-300 bg-rose-50 text-rose-800",
      label: "Ended",
      Icon: Flag,
    },
  };

  const { cls, label, Icon } = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export function PlayerRunStatusBadge({ status }: { status: PlayerRunStatus }) {
  const styles: Record<
    PlayerRunStatus,
    { cls: string; label: string; Icon: typeof Clock }
  > = {
    not_started: {
      cls: "border-slate-300 bg-slate-100 text-slate-700",
      label: "Pre-Start",
      Icon: Clock,
    },
    running: {
      cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
      label: "Running",
      Icon: PlayCircle,
    },
    paused: {
      cls: "border-amber-300 bg-amber-50 text-amber-900",
      label: "Paused",
      Icon: PauseCircle,
    },
    ended: {
      cls: "border-blue-300 bg-blue-50 text-blue-800",
      label: "Finished",
      Icon: CheckCircle2,
    },
    superseded: {
      cls: "border-rose-300 bg-rose-50 text-rose-800",
      label: "Superseded",
      Icon: AlertTriangle,
    },
  };

  const { cls, label, Icon } = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export function TierBadge({
  tierName,
  color = "gold",
}: {
  tierName: string;
  color?: BadgeColor;
}) {
  const styles: Record<BadgeColor, string> = {
    gold: "border-amber-400 bg-amber-100 text-amber-950",
    silver: "border-slate-300 bg-slate-100 text-slate-800",
    bronze: "border-orange-300 bg-orange-100 text-orange-950",
    emerald: "border-emerald-300 bg-emerald-100 text-emerald-950",
    slate: "border-slate-300 bg-slate-100 text-slate-700",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${styles[color]}`}
    >
      <Award className="h-3.5 w-3.5" aria-hidden="true" />
      {tierName}
    </span>
  );
}

export function EligibilityBadge({
  status,
}: {
  status: "ELIGIBLE" | "ALREADY_CLAIMED" | "NOT_ELIGIBLE" | "SUPERSEDED";
}) {
  if (status === "ELIGIBLE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-bold tracking-wide text-emerald-900">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        ELIGIBLE FOR PRIZE
      </span>
    );
  }
  if (status === "ALREADY_CLAIMED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-3 py-1 text-xs font-bold tracking-wide text-rose-900">
        <Lock className="h-4 w-4" aria-hidden="true" />
        ALREADY CLAIMED
      </span>
    );
  }
  if (status === "SUPERSEDED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold tracking-wide text-amber-950">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        SUPERSEDED BY RESCUE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-200 px-3 py-1 text-xs font-bold tracking-wide text-slate-800">
      <XCircle className="h-4 w-4" aria-hidden="true" />
      NOT ELIGIBLE YET
    </span>
  );
}

export function AiChannelBadge({
  channel,
}: {
  channel: "hint" | "grade" | "party_game";
}) {
  if (channel === "party_game") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
        party_game (No Penalty)
      </span>
    );
  }
  if (channel === "grade") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        grade (Rubric AI)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      hint (Counts to Cap)
    </span>
  );
}
