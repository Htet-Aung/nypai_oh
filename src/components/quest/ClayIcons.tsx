"use client";

import { useId, type ReactNode } from "react";

/**
 * Hand-built "clay" 3D objects as inline SVG: soft radial shading, a blurred
 * specular gloss and a ground shadow give the puffy claymorphism look without
 * any image assets. All original artwork.
 */

export type ClayIconName =
  | "robot"
  | "shield"
  | "coins"
  | "cloud"
  | "compass"
  | "rocket"
  | "gem"
  | "star"
  | "trophy"
  | "chest"
  | "owl"
  | "crown"
  | "lock"
  | "flame"
  | "skull"
  | "heart";

interface Shade {
  light: string;
  base: string;
  dark: string;
}

function Body({ id, shade }: { id: string; shade: Shade }) {
  return (
    <radialGradient id={id} cx="34%" cy="26%" r="82%">
      <stop offset="0" stopColor={shade.light} />
      <stop offset="0.55" stopColor={shade.base} />
      <stop offset="1" stopColor={shade.dark} />
    </radialGradient>
  );
}

function Frame({
  size,
  className,
  title,
  children,
  ids,
  hasGround = true,
}: {
  size: number;
  className?: string;
  title?: string;
  children: ReactNode;
  ids: { soft: string; ground: string };
  hasGround?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <filter id={ids.soft} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id={ids.ground} x="-40%" y="-200%" width="180%" height="500%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      {hasGround ? (
        <ellipse cx="32" cy="58.5" rx="19" ry="3.6" fill="#000" opacity="0.42" filter={`url(#${ids.ground})`} />
      ) : null}
      {children}
    </svg>
  );
}

function Gloss({ id, cx, cy, rx, ry, rot = -25, o = 0.6 }: { id: string; cx: number; cy: number; rx: number; ry: number; rot?: number; o?: number }) {
  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={rx}
      ry={ry}
      fill="#fff"
      opacity={o}
      filter={`url(#${id})`}
      transform={`rotate(${rot} ${cx} ${cy})`}
    />
  );
}

export function ClayIcon({
  name,
  size = 56,
  className,
  title,
  layer = "all",
}: {
  name: ClayIconName;
  size?: number;
  className?: string;
  title?: string;
  /** For animation: the icon without its moving part, or only that part (eyes, needle, flame, coin). */
  layer?: "all" | "still" | "moving";
}) {
  const showsStill = layer !== "moving";
  const showsMoving = layer !== "still";
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (suffix: string) => `clay${raw}${suffix}`;
  const ids = { soft: id("s"), ground: id("g") };
  const u = (suffix: string) => `url(#${id(suffix)})`;

  switch (name) {
    case "robot":
      return (
        <Frame size={size} className={className} title={title} ids={ids} hasGround={showsStill}>
          <defs>
            <Body id={id("a")} shade={{ light: "#b9f6ff", base: "#36d0f0", dark: "#0a7fa8" }} />
            <Body id={id("b")} shade={{ light: "#ffe9a0", base: "#ffc83a", dark: "#d9870a" }} />
            <linearGradient id={id("c")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1638" />
              <stop offset="1" stopColor="#1b2d66" />
            </linearGradient>
          </defs>
          {showsStill ? (
            <>
              <line x1="32" y1="17" x2="32" y2="9" stroke="#7fe3f7" strokeWidth="3" strokeLinecap="round" />
              <circle cx="32" cy="8" r="4.2" fill={u("b")} />
              <circle cx="10.5" cy="34" r="4.5" fill={u("a")} />
              <circle cx="53.5" cy="34" r="4.5" fill={u("a")} />
              <rect x="11" y="16" width="42" height="36" rx="15" fill={u("a")} />
              <rect x="17" y="24" width="30" height="19" rx="9.5" fill={u("c")} />
            </>
          ) : null}
          {showsMoving ? (
            <>
              <circle cx="25.5" cy="33.5" r="3.6" fill="#8ff5ff" />
              <circle cx="38.5" cy="33.5" r="3.6" fill="#8ff5ff" />
              <circle cx="25.5" cy="33.5" r="6" fill="#8ff5ff" opacity="0.25" filter={u("s")} />
              <circle cx="38.5" cy="33.5" r="6" fill="#8ff5ff" opacity="0.25" filter={u("s")} />
            </>
          ) : null}
          {showsStill ? (
            <>
              <path d="M27 47h10" stroke="#0a6f93" strokeWidth="2.4" strokeLinecap="round" opacity="0.6" />
              <Gloss id={ids.soft} cx={21} cy={20.5} rx={7} ry={2.6} />
            </>
          ) : null}
        </Frame>
      );

    case "shield":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#c4d0ff", base: "#6d84ff", dark: "#2b3cb8" }} />
            <Body id={id("b")} shade={{ light: "#fff3c4", base: "#ffd34d", dark: "#c98100" }} />
          </defs>
          <path d="M32 6l20 7.5v14.8C52 41 43.8 50.6 32 55 20.2 50.6 12 41 12 28.3V13.5z" fill={u("b")} />
          <path d="M32 10.5l16 6v12.2c0 10.2-6.5 18.2-16 22-9.5-3.8-16-11.8-16-22V16.5z" fill={u("a")} />
          <circle cx="32" cy="27.5" r="5" fill="#16205a" />
          <path d="M29.6 30.5h4.8l1.4 9h-7.6z" fill="#16205a" />
          <Gloss id={ids.soft} cx={24} cy={18} rx={6} ry={2.4} rot={-30} />
        </Frame>
      );

    case "coins":
      return (
        <Frame size={size} className={className} title={title} ids={ids} hasGround={showsStill}>
          <defs>
            <Body id={id("a")} shade={{ light: "#fff3b5", base: "#ffcd3c", dark: "#c47c00" }} />
            <linearGradient id={id("e")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e99b0b" />
              <stop offset="1" stopColor="#a35f00" />
            </linearGradient>
          </defs>
          {showsStill ? (
            <>
              <ellipse cx="22" cy="47" rx="14" ry="6" fill={u("e")} />
              <ellipse cx="22" cy="43.5" rx="14" ry="6" fill={u("a")} />
              <ellipse cx="22" cy="40" rx="14" ry="6" fill={u("e")} />
              <ellipse cx="22" cy="36.5" rx="14" ry="6" fill={u("a")} />
            </>
          ) : null}
          {showsMoving ? (
            <>
              <circle cx="39" cy="31" r="16" fill={u("e")} />
              <circle cx="38" cy="29.5" r="15" fill={u("a")} />
              <circle cx="38" cy="29.5" r="10.5" fill="none" stroke="#d48a00" strokeWidth="2" opacity="0.7" />
              <path
                d="M38 22.5l2.1 4.4 4.8.6-3.5 3.3.9 4.7-4.3-2.3-4.3 2.3.9-4.7-3.5-3.3 4.8-.6z"
                fill="#fff7d6"
                opacity="0.95"
              />
              <Gloss id={ids.soft} cx={31.5} cy={21} rx={5.5} ry={2.2} rot={-35} />
            </>
          ) : null}
        </Frame>
      );

    case "cloud":
      return (
        <Frame size={size} className={className} title={title} ids={ids} hasGround={layer === "all"}>
          <defs>
            <Body id={id("a")} shade={{ light: "#ffffff", base: "#d9e6ff", dark: "#8ea6e0" }} />
            <Body id={id("b")} shade={{ light: "#ffd2a6", base: "#ff9f43", dark: "#d4600a" }} />
          </defs>
          <path
            d="M18.5 49C11.6 49 7 44.4 7 38.6c0-5.6 4.3-10 9.8-10.4C18.4 20.6 24.6 15 32 15c7.5 0 13.8 5.3 15.1 12.6C53 28.2 57 32.7 57 38.4 57 44.3 52.4 49 46 49z"
            fill={u("a")}
          />
          <path d="M26.5 31l-5.5 5.5 5.5 5.5" fill="none" stroke={u("b")} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M37.5 31l5.5 5.5-5.5 5.5" fill="none" stroke={u("b")} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M34 29.5l-4 14" stroke="#ff9f43" strokeWidth="3.4" strokeLinecap="round" />
          <Gloss id={ids.soft} cx={25} cy={21.5} rx={6.5} ry={2.4} rot={-20} o={0.85} />
        </Frame>
      );

    case "compass":
      return (
        <Frame size={size} className={className} title={title} ids={ids} hasGround={showsStill}>
          <defs>
            <Body id={id("a")} shade={{ light: "#b8ffe2", base: "#36dd9c", dark: "#0b8a5c" }} />
            <radialGradient id={id("f")} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#1f3474" />
              <stop offset="1" stopColor="#0b1538" />
            </radialGradient>
            <Body id={id("b")} shade={{ light: "#ffb3c2", base: "#ff5d7d", dark: "#b5173f" }} />
          </defs>
          {showsStill ? (
            <>
              <circle cx="32" cy="31" r="23" fill={u("a")} />
              <circle cx="32" cy="31" r="16.5" fill={u("f")} />
            </>
          ) : null}
          {showsMoving ? (
            <>
              <path d="M32 16.5l4.6 14.5L32 33.5 27.4 31z" fill={u("b")} />
              <path d="M32 45.5L27.4 31 32 28.5 36.6 31z" fill="#eef3ff" />
              <circle cx="32" cy="31" r="2.6" fill="#ffcf3f" />
            </>
          ) : null}
          {showsStill ? (
            <>
              <circle cx="32" cy="10" r="2" fill="#eafff6" opacity="0.9" />
              <Gloss id={ids.soft} cx={22} cy={15.5} rx={6.5} ry={2.4} rot={-35} />
            </>
          ) : null}
        </Frame>
      );

    case "rocket":
      return (
        <Frame size={size} className={className} title={title} ids={ids} hasGround={layer === "all"}>
          <defs>
            <Body id={id("a")} shade={{ light: "#ffffff", base: "#e3e9ff", dark: "#9aa9d6" }} />
            <Body id={id("b")} shade={{ light: "#ffb3c2", base: "#ff5d7d", dark: "#b5173f" }} />
            <Body id={id("c")} shade={{ light: "#bdf3ff", base: "#4cc9ff", dark: "#0b74b8" }} />
            <radialGradient id={id("d")} cx="50%" cy="20%" r="80%">
              <stop offset="0" stopColor="#fff3b0" />
              <stop offset="0.5" stopColor="#ffb02e" />
              <stop offset="1" stopColor="#ff5d2e" stopOpacity="0" />
            </radialGradient>
          </defs>
          {showsMoving ? (
            <>
              <path d="M26 46c0 6 3 10 6 13 3-3 6-7 6-13z" fill={u("d")} />
            </>
          ) : null}
          {showsStill ? (
            <>
              <path d="M22 34l-8 9 2 5 9-6z" fill={u("b")} />
              <path d="M42 34l8 9-2 5-9-6z" fill={u("b")} />
              <path d="M32 5c9 7 12 18 10 34l-3 7H25l-3-7C20 23 23 12 32 5z" fill={u("a")} />
              <path d="M32 5c4.2 3.3 7 7.5 8.6 12.5H23.4C25 12.5 27.8 8.3 32 5z" fill={u("b")} />
              <circle cx="32" cy="27" r="6" fill="#16205a" />
              <circle cx="32" cy="27" r="4.4" fill={u("c")} />
              <Gloss id={ids.soft} cx={27} cy={22} rx={2.2} ry={6} rot={10} o={0.7} />
            </>
          ) : null}
        </Frame>
      );

    case "gem":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <linearGradient id={id("a")} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d7c8ff" />
              <stop offset="0.5" stopColor="#8f7cff" />
              <stop offset="1" stopColor="#4a33c9" />
            </linearGradient>
          </defs>
          <path d="M18 14h28l10 13-24 27L8 27z" fill={u("a")} />
          <path d="M8 27h48M18 14l8 13 6 27M46 14l-8 13-6 27M26 27l6-13 6 13" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.4" />
          <Gloss id={ids.soft} cx={22} cy={19} rx={5} ry={2} rot={-15} />
        </Frame>
      );

    case "star":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#fff6c2", base: "#ffcf3f", dark: "#e08a00" }} />
          </defs>
          <path
            d="M32 6.5c1.4 0 2.6.8 3.2 2l5.6 11.4 12.6 1.8c2.9.4 4 4 1.9 6l-9.1 8.9 2.1 12.5c.5 2.9-2.5 5-5.1 3.7L32 47l-11.2 5.9c-2.6 1.4-5.6-.8-5.1-3.7l2.1-12.5-9.1-8.9c-2.1-2-.9-5.6 1.9-6l12.6-1.8 5.6-11.4c.6-1.2 1.8-2 3.2-2z"
            fill={u("a")}
          />
          <Gloss id={ids.soft} cx={25} cy={20} rx={5.5} ry={2.4} rot={-30} o={0.75} />
        </Frame>
      );

    case "trophy":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#fff3b0", base: "#ffc83a", dark: "#c47700" }} />
            <Body id={id("b")} shade={{ light: "#c4d0ff", base: "#5673ff", dark: "#24359e" }} />
          </defs>
          <path d="M16 13h-6c0 9 4 15 11 16" fill="none" stroke="#e9a10f" strokeWidth="4" strokeLinecap="round" />
          <path d="M48 13h6c0 9-4 15-11 16" fill="none" stroke="#e9a10f" strokeWidth="4" strokeLinecap="round" />
          <path d="M15 8h34v10c0 11-7.6 19-17 19S15 29 15 18z" fill={u("a")} />
          <rect x="28" y="35" width="8" height="8" fill="#d48a00" />
          <rect x="18" y="43" width="28" height="11" rx="4" fill={u("b")} />
          <path d="M32 14.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" fill="#fff7d6" />
          <Gloss id={ids.soft} cx={22} cy={14} rx={2.4} ry={6} rot={8} o={0.7} />
        </Frame>
      );

    case "chest":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#e9a46b", base: "#b8652c", dark: "#6e3612" }} />
            <Body id={id("b")} shade={{ light: "#fff3b0", base: "#ffc83a", dark: "#c47700" }} />
            <radialGradient id={id("c")} cx="50%" cy="100%" r="80%">
              <stop offset="0" stopColor="#fff3b0" />
              <stop offset="1" stopColor="#ffcf3f" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="24" rx="22" ry="12" fill={u("c")} />
          <rect x="9" y="29" width="46" height="25" rx="7" fill={u("a")} />
          <path d="M9 30c0-11 10-18 23-18s23 7 23 18z" fill={u("a")} />
          <rect x="9" y="28" width="46" height="5" fill={u("b")} />
          <rect x="16" y="13.5" width="5" height="40" rx="2" fill={u("b")} opacity="0.95" />
          <rect x="43" y="13.5" width="5" height="40" rx="2" fill={u("b")} opacity="0.95" />
          <rect x="27.5" y="27" width="9" height="11" rx="3" fill={u("b")} />
          <circle cx="32" cy="32" r="1.6" fill="#6e3612" />
          <Gloss id={ids.soft} cx={21} cy={18} rx={6} ry={2.2} rot={-20} />
        </Frame>
      );

    case "owl":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#c4d0ff", base: "#5d78ff", dark: "#2536a8" }} />
            <Body id={id("b")} shade={{ light: "#ffffff", base: "#e9eeff", dark: "#aab8e6" }} />
            <Body id={id("c")} shade={{ light: "#fff3b0", base: "#ffc83a", dark: "#c47700" }} />
          </defs>
          <path d="M14 18l4-11 8 7zM50 18l-4-11-8 7z" fill={u("a")} />
          <ellipse cx="32" cy="34" rx="21" ry="21" fill={u("a")} />
          <ellipse cx="32" cy="42" rx="12" ry="11" fill="#8fa3ff" opacity="0.55" />
          <circle cx="23.5" cy="29" r="8.2" fill={u("b")} />
          <circle cx="40.5" cy="29" r="8.2" fill={u("b")} />
          <circle cx="24.5" cy="29.5" r="4" fill="#0b1638" />
          <circle cx="39.5" cy="29.5" r="4" fill="#0b1638" />
          <circle cx="25.8" cy="28" r="1.4" fill="#fff" />
          <circle cx="40.8" cy="28" r="1.4" fill="#fff" />
          <path d="M29 36h6l-3 5z" fill={u("c")} />
          <path d="M22 51c3 2.5 6 3 10 3s7-.5 10-3" fill="none" stroke={u("c")} strokeWidth="3" strokeLinecap="round" />
          <Gloss id={ids.soft} cx={22} cy={17} rx={6} ry={2.3} rot={-25} o={0.55} />
        </Frame>
      );

    case "crown":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#fff3b0", base: "#ffc83a", dark: "#c47700" }} />
          </defs>
          <path d="M9 22l12 10 11-17 11 17 12-10-5 28H14z" fill={u("a")} />
          <rect x="13" y="45" width="38" height="8" rx="3" fill={u("a")} />
          <circle cx="32" cy="38" r="3.5" fill="#ff5d7d" />
          <circle cx="22" cy="40" r="2.5" fill="#4cc9ff" />
          <circle cx="42" cy="40" r="2.5" fill="#3ee0a1" />
          <circle cx="9" cy="21" r="3" fill={u("a")} />
          <circle cx="32" cy="13" r="3" fill={u("a")} />
          <circle cx="55" cy="21" r="3" fill={u("a")} />
          <Gloss id={ids.soft} cx={22} cy={30} rx={5} ry={2} rot={-30} />
        </Frame>
      );

    case "lock":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#c4d0ff", base: "#6d84ff", dark: "#2b3cb8" }} />
          </defs>
          <path d="M21 28v-6a11 11 0 0 1 22 0v6" fill="none" stroke="#a9b8e6" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="13" y="26" width="38" height="28" rx="9" fill={u("a")} />
          <circle cx="32" cy="38" r="4" fill="#16205a" />
          <rect x="30.2" y="39" width="3.6" height="8" rx="1.8" fill="#16205a" />
          <Gloss id={ids.soft} cx={21} cy={31} rx={5.5} ry={2.2} rot={-20} />
        </Frame>
      );

    case "flame":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <radialGradient id={id("a")} cx="50%" cy="75%" r="75%">
              <stop offset="0" stopColor="#fff3b0" />
              <stop offset="0.45" stopColor="#ffb02e" />
              <stop offset="1" stopColor="#ff4d4d" />
            </radialGradient>
          </defs>
          <path d="M32 5c3 9 14 15 14 30a14 14 0 0 1-28 0c0-7 4-11 6-13 0 5 2 8 5 8-2-9 0-17 3-25z" fill={u("a")} />
          <Gloss id={ids.soft} cx={26} cy={30} rx={2} ry={6} rot={10} o={0.6} />
        </Frame>
      );

    case "skull":
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#ffffff", base: "#e3e9ff", dark: "#9aa9d6" }} />
          </defs>
          <path d="M32 7c12 0 21 8.5 21 20 0 7-3.5 11.5-8 14v8c0 2.5-2 4-4.5 4h-17C21 53 19 51.5 19 49v-8c-4.5-2.5-8-7-8-14C11 15.5 20 7 32 7z" fill={u("a")} />
          <ellipse cx="24" cy="29" rx="5.5" ry="6" fill="#16205a" />
          <ellipse cx="40" cy="29" rx="5.5" ry="6" fill="#16205a" />
          <path d="M32 35l-3 5h6z" fill="#16205a" />
          <path d="M27 46v5M32 46v6M37 46v5" stroke="#9aa9d6" strokeWidth="2" strokeLinecap="round" />
          <Gloss id={ids.soft} cx={22} cy={15} rx={6} ry={2.2} rot={-25} />
        </Frame>
      );

    case "heart":
    default:
      return (
        <Frame size={size} className={className} title={title} ids={ids}>
          <defs>
            <Body id={id("a")} shade={{ light: "#ffc2cf", base: "#ff4d6d", dark: "#b0123d" }} />
          </defs>
          <path d="M32 53S8 39.5 8 23.5C8 15.4 14 10 21 10c4.8 0 8.6 2.5 11 6.4C34.4 12.5 38.2 10 43 10c7 0 13 5.4 13 13.5C56 39.5 32 53 32 53z" fill={u("a")} />
          <Gloss id={ids.soft} cx={19} cy={19} rx={5.5} ry={2.4} rot={-35} o={0.75} />
        </Frame>
      );
  }
}

export type CupTone = "gold" | "silver" | "bronze" | "empty";

const CUP_TONES: Record<CupTone, { body: Shade; edge: string; text: string }> = {
  gold: { body: { light: "#fff6c2", base: "#ffcb3d", dark: "#c97b00" }, edge: "#e09a0c", text: "#3a2300" },
  silver: { body: { light: "#ffffff", base: "#cdd7eb", dark: "#7583a6" }, edge: "#95a3c2", text: "#18213f" },
  bronze: { body: { light: "#ffdcbb", base: "#e0955c", dark: "#8c4a20" }, edge: "#b86a34", text: "#2b1004" },
  empty: { body: { light: "#6f83c4", base: "#3f5194", dark: "#212d5e" }, edge: "#4c5f9f", text: "#ffffff" },
};

/** A wide trophy cup with the score written in its bowl. */
export function ScoreCup({ tone, score, size }: { tone: CupTone; score: number; size: number }) {
  const id = useId();
  const ids = { soft: `${id}soft`, ground: `${id}ground` };
  const cup = CUP_TONES[tone];
  const digits = String(score);
  return (
    <Frame size={size} ids={ids}>
      <defs>
        <Body id={`${id}cup`} shade={cup.body} />
        <Body id={`${id}base`} shade={{ light: "#c4d0ff", base: "#5673ff", dark: "#24359e" }} />
      </defs>
      <path d="M12 11H5c0 10 4.5 17 12 18.5M52 11h7c0 10-4.5 17-12 18.5" fill="none" stroke={cup.edge} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M27.5 40h9l1.5 8h-12z" fill={cup.edge} />
      <rect x="18" y="46.5" width="28" height="9.5" rx="4" fill={`url(#${id}base)`} />
      <path d="M10.5 6h43v12c0 14-9 24-21.5 24S10.5 32 10.5 18z" fill={`url(#${id}cup)`} />
      <rect x="8.5" y="3.5" width="47" height="6" rx="3" fill={cup.edge} />
      <path d="M12 5.5h28" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <Gloss id={ids.soft} cx={16.5} cy={21} rx={2} ry={7} rot={10} o={0.6} />
      <text
        x="32"
        y="28.5"
        textAnchor="middle"
        fontSize={digits.length > 3 ? 13.5 : 17}
        fontWeight="700"
        fill={cup.text}
        style={{ fontFamily: "var(--font-display)" }}
      >
        {digits}
      </text>
    </Frame>
  );
}

/** Per-booth identity: clay object, accent colour and a short playful label. */
export interface BoothTheme {
  icon: ClayIconName;
  accent: string;
  glow: string;
  tagline: string;
}

export function getBoothTheme(courseCode: string): BoothTheme {
  switch (courseCode.toUpperCase()) {
    case "C43":
      return { icon: "robot", accent: "#36d0f0", glow: "rgba(54, 208, 240, 0.45)", tagline: "AI Lab" };
    case "C54":
      return { icon: "shield", accent: "#7d92ff", glow: "rgba(125, 146, 255, 0.45)", tagline: "Cyber Vault" };
    case "C35":
      return { icon: "coins", accent: "#ffc83a", glow: "rgba(255, 200, 58, 0.45)", tagline: "FinTech Bank" };
    case "C85":
      return { icon: "cloud", accent: "#ff9f43", glow: "rgba(255, 159, 67, 0.45)", tagline: "Cloud Forge" };
    case "C36":
      return { icon: "compass", accent: "#36dd9c", glow: "rgba(54, 221, 156, 0.45)", tagline: "Pathfinder" };
    case "C24":
      return { icon: "rocket", accent: "#ff6b8b", glow: "rgba(255, 107, 139, 0.45)", tagline: "Launch Pad" };
    default:
      return { icon: "gem", accent: "#a493ff", glow: "rgba(164, 147, 255, 0.45)", tagline: "Side Quest" };
  }
}
