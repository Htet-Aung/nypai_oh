import {
  Award,
  Bot,
  CheckCircle2,
  Clock,
  FileEdit,
  Flag,
  HelpCircle,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { BadgeColor, SessionStatus } from "@/types/api";

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  const styles: Record<SessionStatus, { cls: string; label: string; Icon: typeof Clock }> = {
    draft: {
      cls: "border-slate-300 bg-slate-100 text-slate-700",
      label: "Draft",
      Icon: FileEdit,
    },
    lobby: {
      cls: "border-amber-300 bg-amber-50 text-amber-800",
      label: "Lobby Open",
      Icon: Clock,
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
  status: "ELIGIBLE" | "ALREADY_CLAIMED" | "NOT_ELIGIBLE";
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
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-200 px-3 py-1 text-xs font-bold tracking-wide text-slate-800">
      <XCircle className="h-4 w-4" aria-hidden="true" />
      NOT ELIGIBLE YET
    </span>
  );
}

export function AiChannelBadge({ channel }: { channel: "hint" | "scenario" }) {
  if (channel === "scenario") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
        scenario (No Penalty)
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
