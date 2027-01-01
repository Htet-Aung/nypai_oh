"use client";

import { useId, type ReactNode } from "react";
import { CrewAnimal } from "@/components/player/crew/CrewAnimal";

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

export interface Shade {
  light: string;
  base: string;
  dark: string;
}

export function Body({ id, shade }: { id: string; shade: Shade }) {
  return (
    <radialGradient id={id} cx="34%" cy="26%" r="82%">
      <stop offset="0" stopColor={shade.light} />
      <stop offset="0.55" stopColor={shade.base} />
      <stop offset="1" stopColor={shade.dark} />
    </radialGradient>
  );
}

export function Frame({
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
        <ellipse data-ground cx="32" cy="58.5" rx="19" ry="3.6" fill="#000" opacity="0.42" filter={`url(#${ids.ground})`} />
      ) : null}
      {children}
    </svg>
  );
}

export function Gloss({ id, cx, cy, rx, ry, rot = -25, o = 0.6 }: { id: string; cx: number; cy: number; rx: number; ry: number; rot?: number; o?: number }) {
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

/**
 * Pictures of the 3D camp icons, facing the player and cropped to the 64 units of the drawing.
 * The camps themselves show animals instead (see components/player/crew).
 */
const CAMP_PICTURES: Partial<Record<ClayIconName, { still: string; moving?: string }>> = {
  robot: { still: "/camps/robot.webp", moving: "/camps/robot-eyes.webp" },
  shield: { still: "/camps/shield.webp" },
  coins: { still: "/camps/coins.webp", moving: "/camps/coins-top.webp" },
  cloud: { still: "/camps/cloud.webp" },
  compass: { still: "/camps/compass.webp", moving: "/camps/compass-needle.webp" },
  rocket: { still: "/camps/rocket.webp" },
  gem: { still: "/camps/gem.webp" },
};

/** Smaller than this the owl doesn't move, because nobody would see it. */
const OWL_MOVES_FROM = 44;

/** The guide is the same 3D owl as on the map. */
function OwlIcon({ size, className = "", title }: { size: number; className?: string; title?: string }) {
  return (
    <span className={`relative block shrink-0 ${className}`} style={{ width: size, height: size }} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <CrewAnimal name="owl" size={size} isStill={size < OWL_MOVES_FROM} />
    </span>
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

  if (name === "owl") return <OwlIcon size={size} className={className} title={title} />;
  const pictures = CAMP_PICTURES[name];
  if (pictures) {
    // The cloud and the rocket float above the ground once they move.
    const hasGround = name === "cloud" || name === "rocket" ? layer === "all" : showsStill;
    return (
      <Frame size={size} className={className} title={title} ids={ids} hasGround={hasGround}>
        {name === "rocket" && showsMoving ? (
          <>
            <defs>
              <radialGradient id={id("d")} cx="50%" cy="20%" r="80%">
                <stop offset="0" stopColor="#fff3b0" />
                <stop offset="0.5" stopColor="#ffb02e" />
                <stop offset="1" stopColor="#ff5d2e" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d="M26 46c0 6 3 10 6 13 3-3 6-7 6-13z" fill={u("d")} />
          </>
        ) : null}
        {showsStill ? <image href={pictures.still} width="64" height="64" /> : null}
        {showsMoving && pictures.moving ? <image href={pictures.moving} width="64" height="64" /> : null}
      </Frame>
    );
  }

  switch (name) {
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

/** Per-booth identity: clay object, accent colour, visitor-friendly topic tag, and booth label. */
export interface BoothTheme {
  icon: ClayIconName;
  accent: string;
  glow: string;
  badge: string;
  tagline: string;
}

export function getBoothTheme(courseCode: string): BoothTheme {
  switch (courseCode.toUpperCase()) {
    case "C43":
      return { icon: "robot", accent: "#36d0f0", glow: "rgba(54, 208, 240, 0.45)", badge: "AI", tagline: "Builder's Journey" };
    case "CITI-AI":
      return { icon: "robot", accent: "#36d0f0", glow: "rgba(54, 208, 240, 0.45)", badge: "AI", tagline: "CITI AI Zone" };
    case "C54":
      return { icon: "shield", accent: "#7d92ff", glow: "rgba(125, 146, 255, 0.45)", badge: "Cyber", tagline: "Defender's Mission" };
    case "CITI-SEC":
      return { icon: "shield", accent: "#7d92ff", glow: "rgba(125, 146, 255, 0.45)", badge: "Cyber", tagline: "CITI Cyber Zone" };
    case "C35":
      return { icon: "coins", accent: "#ffc83a", glow: "rgba(255, 200, 58, 0.45)", badge: "FinTech", tagline: "Block Quest" };
    case "CITI-FIN":
      return { icon: "coins", accent: "#ffc83a", glow: "rgba(255, 200, 58, 0.45)", badge: "FinTech", tagline: "CITI FinTech Zone" };
    case "C85":
      return { icon: "cloud", accent: "#ff9f43", glow: "rgba(255, 159, 67, 0.45)", badge: "Computing", tagline: "AI Companion" };
    case "CITI-SW":
      return { icon: "cloud", accent: "#ff9f43", glow: "rgba(255, 159, 67, 0.45)", badge: "Apps", tagline: "Software & Startups" };
    case "WALL":
      return { icon: "compass", accent: "#36dd9c", glow: "rgba(54, 221, 156, 0.45)", badge: "Careers", tagline: "Stories & Journeys" };
    case "ADVISOR":
      return { icon: "compass", accent: "#36dd9c", glow: "rgba(54, 221, 156, 0.45)", badge: "Advice", tagline: "Course Advisor" };
    case "STARTUP":
      return { icon: "rocket", accent: "#ff6b8b", glow: "rgba(255, 107, 139, 0.45)", badge: "Startups", tagline: "Technopreneurship" };
    case "GALLERY":
      return { icon: "rocket", accent: "#ff6b8b", glow: "rgba(255, 107, 139, 0.45)", badge: "Go Beyond", tagline: "Future Gallery" };
    default:
      return { icon: "gem", accent: "#a493ff", glow: "rgba(164, 147, 255, 0.45)", badge: "Quest", tagline: "Side Quest" };
  }
}
