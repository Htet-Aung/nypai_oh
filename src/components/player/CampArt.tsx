import { memo, type ReactNode } from "react";
import { GRASS } from "@/components/player/DirtTrail";

/*
 * One camp per booth. Drawn for left-hand camps in a 226 x 100 box (right-hand camps are mirrored):
 * the building stands on the left behind the owl, the booth's character in the middle,
 * and the campfire at x 196, y 62.
 */

/**
 * Shared shading, light from the top left. Rendered once by ForestFloor.
 * Not for strokes that are perfectly straight: a gradient draws nothing on those.
 */
export function CampGradients() {
  const linear: Array<[string, string, string]> = [
    ["wood", "#c8935f", "#7a4e2c"],
    ["plank", "#a87345", "#5f3b21"],
    ["stone", "#b9b5d2", "#625d7d"],
    ["purple", "#a18dff", "#4534a8"],
    ["cream", "#fffaf0", "#dcc496"],
    ["orange", "#ffc658", "#e5740a"],
    ["green", "#6be8ae", "#157a51"],
    ["blue", "#7fdcff", "#1a78b8"],
    ["red", "#ff93a9", "#c42a50"],
    ["steel", "#f7faff", "#8c9cc0"],
    ["dark", "#3b4a75", "#131b38"],
    ["window", "#fff6c9", "#ffb634"],
    ["gold", "#fff0a8", "#eb9a0c"],
  ];
  return (
    <defs>
      {linear.map(([id, from, to]) => (
        <linearGradient key={id} id={`dq-c-${id}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      ))}
      <radialGradient id="dq-c-dome" cx="32%" cy="18%" r="95%">
        <stop offset="0" stopColor="#d9fbff" />
        <stop offset="0.4" stopColor="#4cc9ea" />
        <stop offset="1" stopColor="#0f5a7c" />
      </radialGradient>
      <radialGradient id="dq-c-glow">
        <stop offset="0" stopColor="#ffd978" stopOpacity="0.85" />
        <stop offset="1" stopColor="#ffb02e" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const fill = (id: string) => `url(#dq-c-${id})`;

function Shadow({ x, y, rx, ry = 6 }: { x: number; y: number; rx: number; ry?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#0b0a14" opacity="0.38" />;
}

function Coins({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${x} ${y - i * 4})`}>
          <ellipse cy="1.6" rx="7.5" ry="3" fill="#b96f06" />
          <ellipse rx="7.5" ry="3" fill={fill("gold")} />
        </g>
      ))}
    </g>
  );
}

/** Logs with pointed tops, side by side. */
function Palisade({ from, count, y }: { from: number; count: number; y: number }) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const x = from + i * 12;
        const top = y - 34 - (i % 2) * 4;
        return (
          <g key={x}>
            <path d={`M${x} ${y}V${top + 9}l6-10 6 10V${y}z`} fill={fill("wood")} />
            <path d={`M${x + 8} ${top + 3}l4 6V${y}h-4z`} fill="#000" opacity="0.16" />
          </g>
        );
      })}
      <path d={`M${from - 2} ${y - 14}h${count * 12 + 4}`} stroke="#5f3b21" strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

const CAMPS: Record<string, { ground: string; build: ReactNode; front: ReactNode }> = {
  // AI Lab: glass research dome, radar dish, and a little robot helper
  ai: {
    ground: "#7fa9b5",
    build: (
      <>
        <Shadow x={34} y={45} rx={52} />
        <path d="M-14 40a48 48 0 0 1 96 0z" fill={fill("dome")} />
        <path d="M-14 40C-8 26 12 20 34 20s42 6 48 20M-6 14c10-6 24-9 40-9s30 3 40 9M34-8v28M10-1C4 8 2 20 2 34M58-1c6 9 8 21 8 35" stroke="#eafcff" strokeOpacity="0.7" strokeWidth="2" fill="none" />
        <path d="M-6 22C0 4 10-3 20-6c-8 8-13 18-15 30z" fill="#fff" opacity="0.45" />
        <rect x="-18" y="37" width="104" height="9" rx="4.5" fill={fill("steel")} />
        <path d="M18 45V30a16 15 0 0 1 32 0v15z" fill={fill("steel")} />
        <path d="M23 45V31a11 11 0 0 1 22 0v14z" fill={fill("window")} />
        <path d="M34-6l5-14" stroke="#b9c7e3" strokeWidth="5.5" strokeLinecap="round" />
                <g transform="rotate(-24 34 -34)">
          <path d="M8-42c2 17 13 26 26 26s24-9 26-26z" fill={fill("steel")} />
          <ellipse cx="34" cy="-42" rx="26" ry="7" fill="#dbe6fa" />
          <ellipse cx="34" cy="-41.5" rx="20" ry="4.5" fill="#8fa3c9" />
          <path d="M34-42v-15" stroke="#dbe6fa" strokeWidth="3" strokeLinecap="round" />
          <circle cx="34" cy="-59" r="4.5" fill="#ff5d7d" />
        </g>
      </>
    ),
    front: (
      <>
        <Shadow x={153} y={88} rx={17} ry={4} />
        <rect x="140" y="66" width="26" height="18" rx="7" fill={fill("steel")} />
        <rect x="144" y="70" width="18" height="9" rx="4.5" fill="#132743" />
        <circle cx="149" cy="74.5" r="1.9" fill="#5ff5ff" />
        <circle cx="157" cy="74.5" r="1.9" fill="#5ff5ff" />
        <path d="M153 66v-5" stroke="#8c9cc0" strokeWidth="2.5" />
        <circle cx="153" cy="59" r="2.6" fill="#ff5d7d" />
        <rect x="143" y="83" width="20" height="6" rx="3" fill={fill("dark")} />
      </>
    ),
  },
  // Cyber Vault: watchtower over a log wall, with a lock on the gate
  cyber: {
    ground: "#8286b8",
    build: (
      <>
        <Shadow x={36} y={45} rx={42} />
        <path d="M12 46L20-20M60 46L52-20" stroke={fill("wood")} strokeWidth="8" strokeLinecap="round" />
        <path d="M15 34l42-24M57 34L17 8" stroke="#6b4426" strokeWidth="5" strokeLinecap="round" />
        <path d="M30 46V-14M42 46V-14M30 36h12M30 25h12M30 14h12M30 3h12" stroke="#d8a873" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="2" y="-24" width="68" height="9" rx="4" fill={fill("wood")} />
        <rect x="9" y="-52" width="54" height="29" rx="5" fill={fill("plank")} />
        <path d="M9-43h54M9-33h54" stroke="#4d2f1a" strokeOpacity="0.55" strokeWidth="2" />
        <circle cx="36" cy="-37" r="26" fill={fill("glow")} />
        <rect x="20" y="-46" width="32" height="16" rx="4" fill={fill("window")} />
        <path d="M36-46v16" stroke="#6b4426" strokeWidth="3" />
        <path d="M-6-50C10-56 24-70 36-84c12 14 26 28 42 34 2 1 1 4-1 4H-5c-2 0-3-3-1-4z" fill={fill("purple")} />
        <path d="M36-84c12 14 26 28 42 34 2 1 1 4-1 4H46c0-12-4-26-10-38z" fill="#000" opacity="0.18" />
        <path d="M2-52c12-6 22-15 30-25" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
        <path d="M36-84v-14" stroke="#c8935f" strokeWidth="3" strokeLinecap="round" />
        <path d="M37-98l17 5-17 6z" fill="#ffcf3f" />
        <Palisade from={146} count={5} y={42} />
      </>
    ),
    front: (
      <>
        <Shadow x={153} y={89} rx={14} ry={4} />
        <path d="M146 74v-5a7 7 0 0 1 14 0v5" stroke={fill("steel")} strokeWidth="4" fill="none" />
        <rect x="141" y="72" width="24" height="17" rx="5" fill={fill("gold")} />
        <circle cx="153" cy="79" r="2.6" fill="#6b3f04" />
        <path d="M153 79v5" stroke="#6b3f04" strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
  },
  // FinTech Bank: striped market stall and a treasure chest
  fintech: {
    ground: "#d9b06b",
    build: (
      <>
        <Shadow x={34} y={46} rx={50} />
        <path d="M-6 44v-62M74 44v-62" stroke={fill("wood")} strokeWidth="7" strokeLinecap="round" />
        <rect x="-3" y="-20" width="74" height="42" fill="#4d2f1a" />
        <rect x="6" y="-12" width="56" height="4.5" rx="2" fill="#7a4e2c" />
        <circle cx="16" cy="-17" r="5" fill="#4cc9ff" />
        <circle cx="30" cy="-17" r="5" fill="#ff7d92" />
        <rect x="42" y="-23" width="13" height="11" rx="3" fill="#6be8ae" />
        <rect x="-12" y="17" width="92" height="28" rx="5" fill={fill("wood")} />
        <path d="M-12 26h92M-12 35h92" stroke="#5f3b21" strokeOpacity="0.55" strokeWidth="2.4" />
        <rect x="-15" y="13" width="98" height="8" rx="4" fill={fill("plank")} />
        <Coins x={4} y={11} n={4} />
        <Coins x={22} y={11} n={2} />
        <Coins x={46} y={11} n={3} />
        <path d="M-20-22L-6-50h80l14 28z" fill={fill("cream")} />
        <path d="M-20-22L-6-50H7l-6 28zM22-22l3-28h18l3 28zM67-22l-6-28h13l14 28z" fill={fill("orange")} />
        {[-20, 1.6, 23.2, 44.8, 66.4].map((x, i) => (
          <path key={x} d={`M${x}-23h21.6v5a10.8 9 0 0 1-21.6 0z`} fill={i % 2 === 0 ? fill("orange") : fill("cream")} />
        ))}
        <path d="M-4-47h36" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
    front: (
      <>
        <Shadow x={155} y={90} rx={21} ry={4.5} />
        <circle cx="155" cy="68" r="22" fill={fill("glow")} />
        <path d="M137 70c0-13 8-18 18-18s18 5 18 18z" fill={fill("plank")} />
        <ellipse cx="155" cy="70" rx="17" ry="6" fill={fill("gold")} />
        <circle cx="148" cy="67" r="4" fill="#fff0a8" />
        <circle cx="160" cy="66" r="4.5" fill="#ffd34d" />
        <rect x="137" y="71" width="36" height="18" rx="4" fill={fill("wood")} />
        <path d="M137 76h36M145 71v18M165 71v18" stroke="#ffcf3f" strokeWidth="3" />
        <rect x="150.5" y="73" width="9" height="9" rx="2.5" fill={fill("gold")} />
      </>
    ),
  },
  // Cloud Forge: stone smithy with a glowing hearth, and an anvil
  cloud: {
    ground: "#a58580",
    build: (
      <>
        <Shadow x={34} y={46} rx={50} />
        <path d="M46 0v-62h26V0z" fill={fill("stone")} />
        <path d="M50-46h9M61-34h9M49-22h9M61-10h9" stroke="#55506e" strokeWidth="3" strokeLinecap="round" />
        <rect x="42" y="-68" width="34" height="9" rx="4" fill={fill("stone")} />
        <circle cx="58" cy="-80" r="7" fill="#e6ecfb" opacity="0.5" />
        <circle cx="66" cy="-93" r="9.5" fill="#e6ecfb" opacity="0.3" />
        <path d="M-12 45V4C-12-4-6-8 0-8h68c6 0 12 4 12 12v41z" fill={fill("stone")} />
        <path d="M-6 8h15M57 8h16M-6 22h10M64 22h11M-6 36h12M62 36h13M3 15h8M57 15h8M4 29h6M60 29h7" stroke="#55506e" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M-20-6C-6-10 12-22 34-34c14 8 40 24 54 28 3 1 3 6 0 6h-108c-3 0-3-5 0-6z" fill={fill("red")} />
        <path d="M34-34c14 8 40 24 54 28 3 1 3 6 0 6H56C52-12 44-24 34-34z" fill="#000" opacity="0.18" />
        <path d="M-10-7C4-12 18-20 30-27" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
        <path d="M10 45V26a24 21 0 0 1 48 0v19z" fill="#2a1210" />
        <circle cx="34" cy="38" r="30" fill={fill("glow")} />
        <path d="M17 45c0-10 7-13 9-24 6 6 5 11 9 13 3-5 4-9 3-14 9 8 13 15 13 25z" fill="#ff7422" />
        <path d="M26 45c0-7 6-9 8-15 5 5 8 9 8 15z" fill="#ffe694" />
        <path d="M10 45V26a24 21 0 0 1 48 0v19" stroke="#d8d5ea" strokeWidth="4" fill="none" />
      </>
    ),
    front: (
      <>
        <Shadow x={153} y={90} rx={19} ry={4} />
        <path d="M143 90l3-9h15l3 9z" fill={fill("plank")} />
        <path d="M132 65h40c-1 8-8 10-13 11v6h-13v-6c-7 0-13-4-14-11z" fill={fill("dark")} />
        <path d="M134 66h37" stroke="#c5d2f2" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M150 60l16-13" stroke="#c8935f" strokeWidth="4" strokeLinecap="round" />
        <rect x="140" y="54" width="16" height="10" rx="3" transform="rotate(-39 148 59)" fill={fill("steel")} />
      </>
    ),
  },
  // Pathfinder: round tent with a patterned band, and a crossroads sign
  pathfinder: {
    ground: "#a0c46c",
    build: (
      <>
        <Shadow x={34} y={46} rx={52} />
        <path d="M-14 45V4h96v41z" fill={fill("cream")} />
        <path d="M58 4h24v41H58z" fill="#000" opacity="0.1" />
        <path d="M-14 12h96v11h-96z" fill={fill("orange")} />
        <path d="M-10 23l8-11 8 11zM10 23l8-11 8 11zM42 23l8-11 8 11zM62 23l8-11 8 11z" fill="#fff4d6" />
        <path d="M-22 5C0-2 18-20 34-36 50-20 68-2 90 5c3 1 2 6-1 6H-21c-3 0-4-5-1-6z" fill={fill("green")} />
        <path d="M34-36C50-20 68-2 90 5c3 1 2 6-1 6H52C50-6 44-22 34-36z" fill="#000" opacity="0.16" />
        <path d="M-8 1c14-6 26-16 36-26" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
        <path d="M34-36v-20" stroke="#c8935f" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M35-56c8-3 12 4 21 0v13c-9 4-13-3-21 0z" fill={fill("red")} />
        <path d="M19 45V29a15 14 0 0 1 30 0v16z" fill="#4d2f1a" />
        <path d="M19 45V29a15 14 0 0 1 15-14c-2 12-6 22-15 30z" fill={fill("red")} />
        <g transform="translate(12 0)">
        <path d="M176 44v-78" stroke="#8a5a36" strokeWidth="8" strokeLinecap="round" />
        <path d="M174 42v-74" stroke="#c8935f" strokeWidth="3" strokeLinecap="round" />
        <path d="M160-27h38l11 9-11 9h-38z" fill={fill("gold")} />
        <path d="M193-3h-36l-11 9 11 9h36z" fill="#3fbdf0" />
        <path d="M193-3h-36l-4 3.3h40z" fill="#fff" opacity="0.35" />
        <path d="M162 20h32l10 8-10 8h-32z" fill={fill("red")} />
        </g>
      </>
    ),
    front: (
      <>
        <Shadow x={153} y={89} rx={17} ry={4} />
        <path d="M137 86l7-20h20l7 20z" fill="#fff4d6" />
        <path d="M137 86l7-20h9v20z" fill="#e9d8b0" />
        <path d="M145 80c5-9 9 2 14-7" stroke="#e5740a" strokeWidth="2.6" strokeDasharray="3.5 3" fill="none" strokeLinecap="round" />
        <path d="M159 69l5 5m0-5l-5 5" stroke="#c42a50" strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
  },
  // Launch Pad: gantry tower, fuel tank and a control hut
  launch: {
    ground: "#b592a8",
    build: (
      <>
        <Shadow x={34} y={46} rx={46} />
        <rect x="-10" y="6" width="26" height="39" rx="12" fill={fill("steel")} />
        <path d="M-10 21h26v8h-26z" fill={fill("red")} />
        <path d="M-4 14v24" stroke="#fff" strokeOpacity="0.8" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M24 44L56 22M56 44L24 22M24 22L56 0M56 22L24 0M24 0l32-22M56 0L24-22M24-22l32-22M56-22L24-44M24-44l32-20M56-44L24-64" stroke="#ffc2ce" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M24 46V-68M56 46V-68" stroke={fill("red")} strokeWidth="7" strokeLinecap="round" />
        <path d="M22 22h36M22 0h36M22-22h36M22-44h36" stroke="#c42a50" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M54-36h32M54-4h26" stroke={fill("steel")} strokeWidth="7" strokeLinecap="round" />
        <rect x="16" y="-76" width="48" height="10" rx="4" fill={fill("steel")} />
        <circle cx="40" cy="-86" r="16" fill={fill("glow")} />
        <circle cx="40" cy="-83" r="6" fill="#ffcf3f" />
        <Shadow x={186} y={43} rx={30} ry={4} />
        <rect x="160" y="12" width="50" height="31" rx="5" fill={fill("steel")} />
        <rect x="155" y="5" width="60" height="10" rx="5" fill={fill("red")} />
        <rect x="167" y="20" width="22" height="12" rx="3" fill={fill("window")} />
        <path d="M178 20v12" stroke="#8c9cc0" strokeWidth="2.4" />
        <path d="M204 5v-16" stroke="#8c9cc0" strokeWidth="3" strokeLinecap="round" />
        <circle cx="204" cy="-13" r="3.6" fill="#6be8ae" />
      </>
    ),
    front: (
      <>
        <path d="M66 76a50 11 0 0 0 94 0" stroke="#ffcf3f" strokeWidth="3.5" strokeDasharray="8 6" fill="none" opacity="0.75" />
        <Shadow x={154} y={91} rx={14} ry={3.5} />
        <path d="M144 88l8-27c.6-2 3.4-2 4 0l8 27z" fill={fill("orange")} />
        <path d="M149.3 70h9.4l2.1 7h-13.6z" fill="#fff" />
        <rect x="139" y="86" width="30" height="5.5" rx="2.7" fill="#c4560c" />
      </>
    ),
  },
};

function DefaultTent({ accent }: { accent: string }) {
  return (
    <>
      <Shadow x={34} y={46} rx={46} />
      <path d="M34-34L82 45h-96z" fill={accent} />
      <path d="M34-34L82 45H50z" fill="#000" opacity="0.2" />
      <path d="M34-8L50 45H18z" fill="#0b1a1c" />
      <path d="M26-14L-2 34" stroke="#fff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

const STONES = [
  [10, 74, 8], [27, 84, 6], [49, 91, 7], [84, 96, 6], [118, 97, 7], [186, 88, 7], [208, 78, 6], [219, 66, 5], [3, 62, 5],
];
const TUFTS = [[-2, 70], [38, 92], [100, 99], [134, 98], [203, 86], [224, 58]];
/** Bulbs hung from the building to the far side, behind the character. */
const BULBS = [[60, -22], [82, -10], [104, -3], [126, -2], [148, -7], [168, -16], [186, -28]];

function resolveCampArtKey(courseCode: string): string {
  switch (courseCode.toUpperCase()) {
    case "C43":
    case "CITI-AI":
      return "ai";
    case "C54":
    case "CITI-SEC":
      return "cyber";
    case "C35":
    case "CITI-FIN":
      return "fintech";
    case "C85":
    case "CITI-SW":
      return "cloud";
    case "WALL":
    case "ADVISOR":
      return "pathfinder";
    case "STARTUP":
    case "GALLERY":
      return "launch";
    default:
      return courseCode.toUpperCase();
  }
}

export function getGroundColor(courseCode: string): string {
  return CAMPS[resolveCampArtKey(courseCode)]?.ground ?? "#b98b5e";
}

/** Buildings and props of one camp. Its ground is part of the forest floor. */
export const CampGround = memo(function CampGround({
  courseCode,
  accent,
  isMirrored,
}: {
  courseCode: string;
  accent: string;
  isMirrored: boolean;
}) {
  const campKey = resolveCampArtKey(courseCode);
  const camp = CAMPS[campKey];
  return (
    <svg
      viewBox="0 0 226 100"
      className={`absolute inset-x-0 top-[60px] w-full overflow-visible ${isMirrored ? "-scale-x-100" : ""}`}
      aria-hidden="true"
    >
      {campKey === "pathfinder" ? null : (
        <>
          <path d="M190 48v-82" stroke="#8a5a36" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M188.8 46v-79" stroke="#c8935f" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      <path d="M54-26C90 4 150 6 190-32" stroke="#e9d9b6" strokeOpacity="0.7" strokeWidth="1.8" fill="none" />
      {BULBS.map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y + 5} r="7" fill={i % 2 ? accent : "#ffd34d"} opacity="0.25" />
          <circle cx={x} cy={y + 5} r="3.4" fill={i % 2 ? accent : "#ffe694"} />
        </g>
      ))}

      {camp ? camp.build : <DefaultTent accent={accent} />}
      <ellipse cx="113" cy="61" rx="46" ry="10" fill="#0d0a12" opacity="0.34" />
      {camp?.front}

      {/* Log seat by the fire */}
      <ellipse cx="190" cy="80" rx="17" ry="4" fill="#0b0a14" opacity="0.35" />
      <rect x="174" y="70" width="32" height="10" rx="5" fill={fill("plank")} />
      <ellipse cx="203" cy="75" rx="3.6" ry="5" fill="#e6bd8a" />

      {STONES.map(([x, y, r]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={r} ry={r * 0.72} fill="#79809c" />
          <ellipse cx={x - r * 0.2} cy={y - r * 0.2} rx={r * 0.62} ry={r * 0.36} fill="#b4bbd3" />
        </g>
      ))}
      {TUFTS.map(([x, y], i) => (
        <path key={x} d={`M${x - 6} ${y}l-3-8M${x - 1} ${y}v-12M${x + 4} ${y}l4-9`} stroke={i % 3 ? GRASS.light : GRASS.dark} strokeWidth="3" strokeLinecap="round" />
      ))}
    </svg>
  );
});
