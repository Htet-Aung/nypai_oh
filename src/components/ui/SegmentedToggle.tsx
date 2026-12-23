"use client";

import type { LucideIcon } from "lucide-react";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon: LucideIcon;
}

/** Two-way switch with a pill that slides across, like the iOS segmented control. */
export function SegmentedToggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [SegmentOption<T>, SegmentOption<T>];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="clay-inset group relative grid shrink-0 grid-cols-2 rounded-full p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform motion-reduce:transition-none"
        style={{ transform: value === options[1].value ? "translateX(100%)" : "none" }}
      >
        {/* Shrinks a little while pressed */}
        <span className="block h-full rounded-full bg-gold shadow-[0_3px_10px_-3px_rgba(255,207,63,0.65)] transition-transform duration-200 group-active:scale-[0.94]" />
      </span>
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`relative inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition-colors duration-200 ${
            value === option ? "text-[#3a2300]" : "text-ink-soft"
          }`}
        >
          <Icon className="h-3.5 w-3.5 max-[389px]:hidden" aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  );
}
