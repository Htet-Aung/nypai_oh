import { GRASS } from "@/components/player/DirtTrail";

/* The start of the trail. Drawn around (0, 0), where the trail begins; the campfire burns at (0, 20). */

const fill = (id: string) => `url(#dq-c-${id})`;

function Shadow({ x, y, rx, ry = 6 }: { x: number; y: number; rx: number; ry?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#0b0a14" opacity="0.38" />;
}

/** Ridge tent seen from the front corner: lit doorway, side wall and guy ropes. */
function RidgeTent({ x, y, s, cloth, flip }: { x: number; y: number; s: number; cloth: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Shadow x={4} y={2} rx={62} ry={9} />
      <path d="M-50-2l-12 6M62-6l12 6M-8-64l-52 64" stroke="#e9d9b6" strokeOpacity="0.55" strokeWidth="1.6" />
      <path d="M-8-66L38-58 64-5 34 2z" fill={fill(cloth)} />
      <path d="M-8-66L38-58 64-5 34 2z" fill="#000" opacity="0.26" />
      <path d="M12-62l32 60M26-60l28 57" stroke="#fff" strokeOpacity="0.14" strokeWidth="2.5" />
      <path d="M-8-66L34 2h-84z" fill={fill(cloth)} />
      <path d="M-8-50L14 2h-44z" fill="#2b1a12" />
      <path d="M-8-44L9 2h-34z" fill={fill("window")} opacity="0.85" />
      <path d="M-8-50C-12-26-20-10-30 2h13c6-12 9-30 9-52z" fill={fill("cream")} />
      <path d="M-8-50C-4-26 4-10 14 2H2C-4-10-8-30-8-50z" fill={fill("cream")} />
      <path d="M-12-58L-42-8" stroke="#fff" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M-50 2h84" stroke="#000" strokeOpacity="0.22" strokeWidth="3" strokeLinecap="round" />
      <path d="M-8-66l-1.5-9M38-58l1-8" stroke="#8a5a36" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function LogSeat({ x, y, w, tilt }: { x: number; y: number; w: number; tilt: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <ellipse cy="9" rx={w / 2 + 3} ry="4.5" fill="#0b0a14" opacity="0.35" />
      <rect x={-w / 2} y="-6" width={w} height="13" rx="6.5" fill={fill("plank")} />
      <path d={`M${-w / 2 + 8}-2.5h${w - 22}`} stroke="#d8a873" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx={w / 2 - 4} cy="0.5" rx="4.5" ry="6.5" fill="#e6bd8a" />
      <ellipse cx={w / 2 - 4} cy="0.5" rx="2" ry="3" fill="#b98452" />
    </g>
  );
}

const BULBS = [
  [-112, -78], [-91, -73], [-70, -79], [70, -79], [91, -73], [112, -78],
];
const STONES = [
  [-140, 16, 8], [-124, 36, 6], [-101, 49, 8], [-72, 57, 6], [72, 58, 7], [98, 50, 6], [124, 37, 8], [141, 18, 6],
];
const TUFTS = [
  [-150, 6], [-133, 30], [-88, 57], [-58, 63], [56, 64], [86, 58], [112, 47], [135, 29], [151, 5], [-120, -28], [122, -28],
];

export function BaseCamp() {
  return (
    <g strokeLinejoin="round">
      <ellipse cx="-26" cy="2" rx="50" ry="9" fill="#c59d70" opacity="0.35" />
      <ellipse cx="48" cy="26" rx="38" ry="7" fill="#c59d70" opacity="0.3" />
      <ellipse cx="0" cy="25" rx="34" ry="11" fill="#33231a" opacity="0.45" />

      {/* Poles, lights and the sign */}
      {[-126, 126].map((x) => (
        <g key={x}>
          <Shadow x={x} y={6} rx={11} ry={3.5} />
          <path d={`M${x} 6v-96`} stroke="#7a4e2c" strokeWidth="7" strokeLinecap="round" />
          <path d={`M${x - 1.5} 4v-93`} stroke="#c8935f" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ))}
      <path d="M-126-88C-104-68-78-66-52-92M126-88C104-68 78-66 52-92" stroke="#e9d9b6" strokeOpacity="0.75" strokeWidth="2" fill="none" />
      {BULBS.map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y + 6} r="9" fill={i % 2 ? "#7fe8ff" : "#ffd34d"} opacity="0.25" />
          <circle cx={x} cy={y + 6} r="4.3" fill={i % 2 ? "#aef1ff" : "#ffe694"} />
        </g>
      ))}

      <RidgeTent x={-76} y={2} s={1.02} cloth="orange" />
      <RidgeTent x={80} y={-4} s={0.86} cloth="blue" flip />

      <rect x="-53" y="-104" width="106" height="30" rx="9" fill="#4d2f1a" />
      <rect x="-53" y="-107" width="106" height="30" rx="9" fill={fill("wood")} />
      <path d="M-45-100h60M-20-83h64" stroke="#5f3b21" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
      <circle cx="-45" cy="-92" r="2.4" fill="#4d2f1a" />
      <circle cx="45" cy="-92" r="2.4" fill="#4d2f1a" />
      <text x="0" y="-86.5" textAnchor="middle" fontSize="16.5" fontWeight="700" fill="#2f1a0c" style={{ fontFamily: "var(--font-display)" }}>
        Base camp
      </text>

      {/* Backpack by the first tent, supplies by the second */}
      <Shadow x={-24} y={6} rx={13} ry={3.5} />
      <rect x="-35" y="-21" width="22" height="26" rx="8" fill={fill("red")} />
      <path d="M-35-12c6 5 16 5 22 0v-2c0-4-4-7-8-7h-6c-4 0-8 3-8 7z" fill="#8e1f3c" />
      <rect x="-31" y="-5" width="14" height="8" rx="3" fill="#ffb3c2" />
      <rect x="-36" y="-27" width="24" height="8" rx="4" fill={fill("green")} />
      <Shadow x={32} y={4} rx={15} ry={3.5} />
      <rect x="20" y="-14" width="23" height="18" rx="3" fill={fill("wood")} />
      <path d="M20-5h23M31.5-14v18" stroke="#5f3b21" strokeOpacity="0.6" strokeWidth="2" />
      <circle cx="31" cy="-22" r="16" fill={fill("glow")} />
      <rect x="26" y="-28" width="10" height="13" rx="3" fill={fill("window")} />
      <path d="M25-28h12M25-15h12M28-29c0-6 6-6 6 0" stroke="#3b4a75" strokeWidth="2.6" strokeLinecap="round" fill="none" />

      {/* Cooking fire: ring of stones, tripod and kettle */}
      <LogSeat x={-64} y={32} w={46} tilt={-7} />
      <LogSeat x={66} y={32} w={46} tilt={8} />
      {Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2;
        return <ellipse key={i} cx={Math.cos(angle) * 25} cy={24 + Math.sin(angle) * 9} rx="6" ry="4.5" fill={i % 2 ? "#8d93ad" : "#a9afc8"} />;
      })}
      <path d="M0-36L-25 25M0-36L25 25" stroke="#7a4e2c" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M0-36v12" stroke="#8c9cc0" strokeWidth="2" />
      <path d="M-9-19c0-9 18-9 18 0" stroke="#8c9cc0" strokeWidth="2.4" fill="none" />
      <path d="M-12-19h24c2 11-3 17-12 17s-14-6-12-17z" fill={fill("dark")} />
      <path d="M-8-15c0 5 1 8 4 10" stroke="#aab6dc" strokeWidth="2.4" strokeLinecap="round" fill="none" />

      {STONES.map(([x, y, r]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={r} ry={r * 0.72} fill="#79809c" />
          <ellipse cx={x - r * 0.2} cy={y - r * 0.2} rx={r * 0.62} ry={r * 0.36} fill="#b4bbd3" />
        </g>
      ))}
      {TUFTS.map(([x, y], i) => (
        <path key={x} d={`M${x - 6} ${y}l-3-8M${x - 1} ${y}v-12M${x + 4} ${y}l4-9`} stroke={i % 3 ? GRASS.light : GRASS.dark} strokeWidth="3" strokeLinecap="round" />
      ))}
    </g>
  );
}
