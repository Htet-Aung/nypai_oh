"use client";

import { useId, type ReactNode } from "react";
import type { QuestNoticeKind } from "@/components/player/use-quest-notices";
import { Body, Frame, Gloss, type Shade } from "@/components/quest/ClayIcons";

const BLUE: Shade = { light: "#c4d0ff", base: "#6d84ff", dark: "#2b3cb8" };
const GOLD: Shade = { light: "#fff3c4", base: "#ffd34d", dark: "#c98100" };
const MINT: Shade = { light: "#c9ffe6", base: "#3fdc9b", dark: "#0e8a5b" };
const CORAL: Shade = { light: "#ffc9c4", base: "#ff6f6b", dark: "#b32838" };
const INK = "#16205a";

const SHADES: Record<QuestNoticeKind | "bell", Shade> = {
  party: BLUE,
  paused: GOLD,
  resumed: MINT,
  time: GOLD,
  offline: BLUE,
  error: CORAL,
  bell: GOLD,
};

/** The stopwatch for everything about the player's time, with a different sign on its face. */
function Stopwatch({ main, face, children }: { main: string; face: string; children: ReactNode }) {
  return (
    <>
      <rect x="27" y="4" width="10" height="9" rx="3.5" fill={main} />
      <rect x="45" y="10" width="8" height="9" rx="3.5" fill={main} transform="rotate(42 49 14.5)" />
      <circle cx="32" cy="34" r="22" fill={main} />
      <circle cx="32" cy="34" r="15.5" fill={face} />
      {children}
    </>
  );
}

/** What a message is about, drawn in the same clay style as the booths. */
export function NoticeIcon({ kind, size, className }: { kind: QuestNoticeKind | "bell"; size: number; className?: string }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (suffix: string) => `notice${raw}${suffix}`;
  const main = `url(#${id("a")})`;
  const face = `url(#${id("f")})`;
  const line = { fill: "none", stroke: INK, strokeWidth: 4.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  const drawings: Record<QuestNoticeKind | "bell", ReactNode> = {
    party: (
      <>
        <path d="M20 17h24c9 0 13 9 14 21 .8 9.5-7.5 13-12.5 6.5L42 40H22l-3.5 4.5C13.5 51 5.2 47.5 6 38c1-12 5-21 14-21z" fill={main} />
        <path d="M20.5 24.5v10M15.5 29.5h10" {...line} stroke="#fff" />
        <circle cx="47" cy="26" r="3.4" fill="#ffd34d" />
        <circle cx="41" cy="32" r="3.4" fill="#ff8f8a" />
        <Gloss id={id("s")} cx={25} cy={20.5} rx={7} ry={1.8} rot={-4} />
      </>
    ),
    paused: (
      <Stopwatch main={main} face={face}>
        <path d="M27 28.5v11M37 28.5v11" {...line} strokeWidth={5} />
        <Gloss id={id("s")} cx={19.5} cy={20} rx={6} ry={2} rot={-42} />
      </Stopwatch>
    ),
    resumed: (
      <Stopwatch main={main} face={face}>
        <path d="M28.5 28l10 6-10 6z" {...line} fill={INK} strokeWidth={3} />
        <Gloss id={id("s")} cx={19.5} cy={20} rx={6} ry={2} rot={-42} />
      </Stopwatch>
    ),
    time: (
      <Stopwatch main={main} face={face}>
        <path d="M32 25v9l6 4" {...line} />
        <Gloss id={id("s")} cx={19.5} cy={20} rx={6} ry={2} rot={-42} />
      </Stopwatch>
    ),
    offline: (
      <>
        <path d="M18 49a12 12 0 0 1-1.5-23.9A16.5 16.5 0 0 1 48 23.5 13 13 0 0 1 46 49z" fill={main} />
        <path d="M26 30l12 12M38 30L26 42" {...line} stroke="#fff" />
        <Gloss id={id("s")} cx={26} cy={18.5} rx={6} ry={2.2} />
      </>
    ),
    error: (
      <>
        <path d="M32 12L54 48H10z" fill={main} stroke={main} strokeWidth="9" strokeLinejoin="round" />
        <path d="M32 24v11" {...line} stroke="#fff" strokeWidth={5.5} />
        <circle cx="32" cy="44" r="3.2" fill="#fff" />
        <Gloss id={id("s")} cx={25} cy={18} rx={6} ry={2} rot={-58} />
      </>
    ),
    bell: (
      <>
        <circle cx="32" cy="50" r="6" fill="#c98100" />
        <path d="M32 7c10 0 16 7 16 17 0 11 3 14 6 18 2 3 0 6-3 6H13c-3 0-5-3-3-6 3-4 6-7 6-18 0-10 6-17 16-17z" fill={main} />
        <Gloss id={id("s")} cx={24} cy={17} rx={6} ry={2.4} rot={-50} />
      </>
    ),
  };

  return (
    <Frame size={size} className={className} ids={{ soft: id("s"), ground: id("g") }} hasGround={kind !== "bell"}>
      <defs>
        <Body id={id("a")} shade={SHADES[kind]} />
        <linearGradient id={id("f")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe6ff" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      {drawings[kind]}
    </Frame>
  );
}
