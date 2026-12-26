"use client";

import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";

/** Shared look for all question modules: the question's sign, cooldown meter and solved banner. */

/** The question on a wooden sign, hanging over the top edge of its card. */
export function QuestionSign({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  const className = "dq-sign dq-question-sign block font-display text-xl font-semibold leading-snug";
  return htmlFor ? (
    <label htmlFor={htmlFor} className={className}>
      {children}
    </label>
  ) : (
    <p className={className}>{children}</p>
  );
}

export function CooldownBar({
  seconds,
  totalSeconds,
  label = "Try again in",
}: {
  seconds: number;
  totalSeconds: number;
  label?: string;
}) {
  const pct = Math.min(100, Math.max(0, (seconds / Math.max(1, totalSeconds)) * 100));
  return (
    <div className="dq-shake space-y-2 rounded-[20px] border border-amber/50 bg-[linear-gradient(180deg,rgba(255,176,46,0.22),rgba(255,176,46,0.08))] px-4 py-3" role="status">
      <div className="flex items-center justify-between text-sm font-extrabold text-[#ffe6b8]">
        <span className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber" aria-hidden="true" />
          {label}
        </span>
        <span className="dq-num text-lg text-gold">{seconds}s</span>
      </div>
      <div className="track track-gold h-2.5">
        <i style={{ width: `calc(${pct}% - 4px)`, transition: "width 250ms linear" }} />
      </div>
    </div>
  );
}

export function SolvedBanner({ text = "Booth cleared!" }: { text?: string }) {
  return (
    <div className="dq-stamp flex items-center justify-center gap-3 rounded-[22px] border-2 border-mint/70 bg-[linear-gradient(180deg,rgba(62,224,161,0.28),rgba(62,224,161,0.1))] px-4 py-3 shadow-[0_0_24px_rgba(62,224,161,0.25)]" style={{ "--rot": "-2deg" } as React.CSSProperties}>
      <ClayIcon name="star" size={36} />
      <span className="font-display text-xl font-bold text-mint">{text}</span>
      <ClayIcon name="star" size={36} />
    </div>
  );
}
