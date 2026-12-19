"use client";

import type { CSSProperties } from "react";

export function PassportCrest({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "sm" ? 24 : size === "lg" ? 52 : 40;
  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="24"
        cy="24"
        r="21"
        stroke="#D4A843"
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />
      <circle cx="24" cy="24" r="16.5" stroke="#F2CF78" strokeWidth="1.2" />
      <path
        d="M24 11L26.8 19.2L35 22L26.8 24.8L24 33L21.2 24.8L13 22L21.2 19.2L24 11Z"
        stroke="#F2CF78"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="rgba(212, 168, 67, 0.18)"
      />
      <circle cx="24" cy="22" r="2.2" fill="#F2CF78" />
      <path
        d="M17 35.5C19.2 37.2 21.5 38 24 38C26.5 38 28.8 37.2 31 35.5"
        stroke="#D4A843"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PassportCoverBanner({
  title = "DISCOVERY QUEST",
  subtitle = "NYP SIT OPEN HOUSE 2027",
  compact = false,
  mrzLine,
}: {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  mrzLine?: string;
}) {
  return (
    <div className="overflow-hidden border-b border-[#d4c8b4] shadow-xs">
      <div className="relative bg-[#6b1426] px-4 py-4 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-sm border border-[#d4a843]/70"
        />
        <div className="relative flex flex-col items-center justify-center gap-1.5">
          {compact ? (
            <div className="flex items-center gap-2">
              <PassportCrest size="sm" />
              <p className="font-passport-display text-sm font-bold tracking-[0.14em] text-[#f2cf78]">
                {title} · {subtitle}
              </p>
            </div>
          ) : (
            <>
              <PassportCrest size="lg" />
              <h1 className="font-passport-display mt-1 text-xl font-bold tracking-[0.12em] text-[#f2cf78] sm:text-2xl">
                {title}
              </h1>
              <p className="font-passport-mono text-[11px] font-bold tracking-[0.18em] text-[#f5e3b3]">
                {subtitle}
              </p>
            </>
          )}
        </div>
      </div>

      {mrzLine ? (
        <div className="flex items-center justify-between gap-2 bg-[#f3ece0] px-3 py-2 text-center">
          <span
            aria-hidden="true"
            className="font-passport-mono text-xs font-bold tracking-tighter text-[#8a6414]"
          >
            &gt;&gt;&gt;
          </span>
          <p className="font-passport-mono truncate text-xs font-bold tracking-[0.06em] text-[#1c1514]">
            {mrzLine}
          </p>
          <span
            aria-hidden="true"
            className="font-passport-mono text-xs font-bold tracking-tighter text-[#8a6414]"
          >
            &gt;&gt;&gt;
          </span>
        </div>
      ) : null}
    </div>
  );
}

interface StampStyle {
  borderClass: string;
  textClass: string;
  bgClass: string;
  shapeClass: string;
  rot: string;
}

function getBoothStampStyle(courseCode: string): StampStyle {
  switch (courseCode.toUpperCase()) {
    case "C43":
      return {
        borderClass: "border-[#0f766e]",
        textClass: "text-[#0f766e]",
        bgClass: "bg-[#0f766e]/[0.07]",
        shapeClass: "rounded-[999px]",
        rot: "-6deg",
      };
    case "C54":
      return {
        borderClass: "border-[#5b21b6]",
        textClass: "text-[#5b21b6]",
        bgClass: "bg-[#5b21b6]/[0.07]",
        shapeClass: "rounded-lg",
        rot: "5deg",
      };
    case "C35":
      return {
        borderClass: "border-[#047857]",
        textClass: "text-[#047857]",
        bgClass: "bg-[#047857]/[0.07]",
        shapeClass: "rounded-2xl",
        rot: "-5deg",
      };
    case "C85":
      return {
        borderClass: "border-[#b45309]",
        textClass: "text-[#b45309]",
        bgClass: "bg-[#b45309]/[0.07]",
        shapeClass: "rounded-full",
        rot: "6deg",
      };
    case "C36":
      return {
        borderClass: "border-[#1d4ed8]",
        textClass: "text-[#1d4ed8]",
        bgClass: "bg-[#1d4ed8]/[0.07]",
        shapeClass: "rounded-[999px]",
        rot: "-4deg",
      };
    default:
      return {
        borderClass: "border-[#9f1239]",
        textClass: "text-[#9f1239]",
        bgClass: "bg-[#9f1239]/[0.07]",
        shapeClass: "rounded-md",
        rot: "4deg",
      };
  }
}

export function PassportStamp({
  courseCode,
  status,
  points,
}: {
  courseCode: string;
  status: "solved" | "pending" | "flagged" | "excluded" | "unsolved";
  points?: number;
}) {
  if (status === "unsolved") {
    return (
      <div className="flex h-16 w-22 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#bfb39f] bg-[#f6f1e8]/70 px-1.5 text-center">
        <span className="font-passport-mono text-[10px] font-bold leading-tight tracking-wider text-[#6b5d54] uppercase">
          STAMP
          <br />
          PENDING
        </span>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div
        style={{ "--stamp-rot": "4deg" } as CSSProperties}
        className="passport-stamp-animated flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-double border-[#92400e] bg-[#fef3c7]/70 px-1.5 text-center text-[#92400e]"
      >
        <span className="font-passport-mono text-[9px] font-extrabold tracking-widest uppercase">
          CUSTOMS
        </span>
        <span className="font-passport-mono text-xs font-extrabold tracking-wide uppercase">
          REVIEW
        </span>
      </div>
    );
  }

  if (status === "flagged") {
    return (
      <div
        style={{ "--stamp-rot": "-4deg" } as CSSProperties}
        className="passport-stamp-animated flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-double border-[#9f1239] bg-[#ffe4e6]/70 px-1.5 text-center text-[#9f1239]"
      >
        <span className="font-passport-mono text-[9px] font-extrabold tracking-widest uppercase">
          REVIEW
        </span>
        <span className="font-passport-mono text-xs font-extrabold tracking-wide uppercase">
          FLAGGED
        </span>
      </div>
    );
  }

  if (status === "excluded") {
    return (
      <div
        style={{ "--stamp-rot": "-3deg" } as CSSProperties}
        className="passport-stamp-animated flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-double border-[#564843] bg-[#ebe4d7]/80 px-1.5 text-center text-[#564843]"
      >
        <span className="font-passport-mono text-[9px] font-extrabold tracking-widest uppercase">
          RESCUE
        </span>
        <span className="font-passport-mono text-xs font-extrabold tracking-wide uppercase">
          CREDITED
        </span>
      </div>
    );
  }

  const style = getBoothStampStyle(courseCode);

  return (
    <div
      style={{ "--stamp-rot": style.rot } as CSSProperties}
      className={`passport-stamp-animated flex min-h-16 w-24 shrink-0 flex-col items-center justify-center border-2 border-double px-2 py-1 text-center ${style.borderClass} ${style.textClass} ${style.bgClass} ${style.shapeClass}`}
    >
      <span className="font-passport-mono text-[9px] font-extrabold tracking-widest uppercase">
        CLEARED
      </span>
      <span className="font-passport-mono text-lg font-extrabold leading-none">
        {points ?? 0}
      </span>
      <span className="font-passport-mono mt-0.5 text-[8px] font-bold tracking-wider uppercase opacity-85">
        NYP · {courseCode}
      </span>
    </div>
  );
}

export function PassportPageDivider({ pageNumber }: { pageNumber: number }) {
  return (
    <div className="flex items-center gap-3 py-1" aria-hidden="true">
      <div className="h-px flex-1 border-t border-dashed border-[#c8bdaa]" />
      <span className="font-passport-mono text-[11px] font-bold text-[#7a6a63]">
        {String(pageNumber).padStart(2, "0")}
      </span>
      <div className="h-px flex-1 border-t border-dashed border-[#c8bdaa]" />
    </div>
  );
}
