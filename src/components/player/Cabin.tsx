"use client";

import { memo } from "react";

/* The end of the trail. 240 x 214, with the doorstep at (120, 180). */

const fill = (id: string) => `url(#dq-c-${id})`;

function Window({ x }: { x: number }) {
  return (
    <g>
      <circle cx={x + 17} cy="133" r="34" fill={fill("glow")} opacity="0.8" />
      <rect x={x - 10} y="117" width="10" height="33" rx="2.5" fill={fill("green")} />
      <rect x={x + 34} y="117" width="10" height="33" rx="2.5" fill={fill("green")} />
      <path d={`M${x - 8} 124h6M${x - 8} 131h6M${x - 8} 138h6M${x + 36} 124h6M${x + 36} 131h6M${x + 36} 138h6`} stroke="#0e5a3b" strokeWidth="2" strokeLinecap="round" />
      <rect x={x - 2} y="115" width="38" height="37" rx="5" fill="#5f3b21" />
      <rect x={x + 2} y="119" width="30" height="29" rx="3" fill={fill("window")} />
      <path d={`M${x + 2} 119h11c0 8-4 13-11 15zM${x + 32} 119h-11c0 8 4 13 11 15z`} fill="#fff" opacity="0.75" />
      <path d={`M${x + 17} 119v29M${x + 2} 134h30`} stroke="#5f3b21" strokeWidth="3" />
      {/* Flower box */}
      <path d={`M${x} 151c2-7 6-6 8-3 2-6 8-6 10 0 3-5 8-5 10 0 2-4 5-3 6 3z`} fill="#2f9a63" />
      {[4, 12, 21, 30].map((dx, i) => (
        <circle key={dx} cx={x + dx} cy={i % 2 ? 145 : 148} r="3.2" fill={["#ff7d92", "#ffd34d", "#ff9f43", "#c08bff"][i]} />
      ))}
      <rect x={x - 3} y="150" width="40" height="9" rx="3" fill={fill("wood")} />
    </g>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y + 6} r="15" fill={fill("glow")} />
      <path d={`M${x} ${y - 6}v5`} stroke="#2b1a12" strokeWidth="2" />
      <rect x={x - 4.5} y={y} width="9" height="12" rx="2.5" fill={fill("window")} />
      <path d={`M${x - 5.5} ${y}h11M${x - 5.5} ${y + 12}h11`} stroke="#3b4a75" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

const LOG_ROWS = [106, 118, 130, 142, 154, 166];
/** Rows of rounded shingles across the sloping roof, narrower towards the ridge. */
const SHINGLES = [0, 1, 2, 3, 4].flatMap((row) => {
  const y = 50 + row * 12;
  const left = 46 - row * 5.6;
  const right = 194 + row * 5.6;
  const count = 9;
  const step = (right - left) / count;
  return Array.from({ length: count + (row % 2) }, (_, i) => ({
    key: `${row}-${i}`,
    x: left + (i - (row % 2) * 0.5) * step,
    y,
    w: step,
    tone: (row * 3 + i * 5) % 4,
    left,
    right,
  }));
});
const SHINGLE_TONES = ["#d9543f", "#c9432f", "#e2674a", "#bb3a2a"];
const WOODPILE = [[212, 176], [224, 176], [236, 176], [218, 166], [230, 166], [224, 156]];

export const Cabin = memo(function Cabin({ isDoorOpen }: { isDoorOpen: boolean }) {
  return (
    <div className="relative h-[214px] w-[240px]" aria-hidden="true">
      <span className="dq-smoke left-[163px] top-0" />
      <span className="dq-smoke left-[167px] top-0 [animation-delay:-2s]" />
      <svg viewBox="0 0 240 214" className="absolute inset-0 block h-full w-full overflow-visible">
        <ellipse cx="120" cy="184" rx="122" ry="15" fill="#03100f" opacity="0.42" />

        {/* Chimney */}
        <path d="M160 74V20h28v54z" fill={fill("stone")} />
        <path d="M164 32h9M178 40h8M164 48h8M176 56h9" stroke="#55506e" strokeWidth="3" strokeLinecap="round" />
        <rect x="155" y="13" width="38" height="10" rx="4" fill={fill("stone")} />

        {/* Log walls with the cut ends showing at each corner */}
        <rect x="30" y="98" width="180" height="82" rx="4" fill="#4d2f1a" />
        {LOG_ROWS.map((y) => (
          <g key={y}>
            <rect x="24" y={y - 6} width="192" height="12.5" rx="6" fill={fill("wood")} />
            <path d={`M34 ${y - 2.5}h172`} stroke="#fff" strokeOpacity="0.16" strokeWidth="2" strokeLinecap="round" />
            {[26, 214].map((x) => (
              <g key={x}>
                <circle cx={x} cy={y} r="6.6" fill="#e6bd8a" />
                <circle cx={x} cy={y} r="3.4" fill="none" stroke="#a87345" strokeWidth="1.6" />
              </g>
            ))}
          </g>
        ))}
        <path d="M24 100h192v9H24z" fill="#000" opacity="0.24" />

        <Window x={44} />
        <Window x={162} />

        {/* Main roof */}
        <path d="M44 40h152c4 0 6 2 8 6l26 52c2 4 0 8-5 8H15c-5 0-7-4-5-8l26-52c2-4 4-6 8-6z" fill="#8d2a1e" />
        <g>
          {SHINGLES.map(({ key, x, y, w, tone, left, right }) => {
            const from = Math.max(x, left);
            const to = Math.min(x + w, right);
            return to - from < 3 ? null : (
              <path key={key} d={`M${from.toFixed(1)} ${y - 8}H${to.toFixed(1)}V${y + 1}q0 6-6 6H${(from + 6).toFixed(1)}q-6 0-6-6z`} fill={SHINGLE_TONES[tone]} />
            );
          })}
        </g>
        <path d="M52 48L24 98" stroke="#fff" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />
        <rect x="36" y="35" width="168" height="10" rx="5" fill={fill("wood")} />
        <path d="M12 103h216" stroke={fill("wood")} strokeWidth="8" strokeLinecap="round" />
        <rect x="8" y="99" width="224" height="8" rx="4" fill={fill("wood")} />

        {/* Lights along the eaves */}
        <path d="M14 108c18 10 34 10 52 0M174 108c18 10 34 10 52 0" stroke="#e9d9b6" strokeOpacity="0.8" strokeWidth="1.6" fill="none" />
        {[[24, 113], [40, 116], [56, 113], [184, 113], [200, 116], [216, 113]].map(([x, y], i) => (
          <g key={x}>
            <circle cx={x} cy={y + 2} r="7" fill={i % 2 ? "#7fe8ff" : "#ffd34d"} opacity="0.28" />
            <circle cx={x} cy={y + 2} r="3.2" fill={i % 2 ? "#aef1ff" : "#ffe694"} />
          </g>
        ))}

        {/* Doorway: warm room behind a door that swings open */}
        <rect x="97" y="117" width="46" height="63" rx="7" fill="#4d2f1a" />
        <rect x="102" y="122" width="36" height="58" rx="4" fill={fill("window")} />
        <path d="M108 180v-20h10v20M110 160v-9h6v9" stroke="#e5a03a" strokeWidth="2.6" fill="none" />
        <circle cx="129" cy="140" r="5" fill="#ff9f43" />
        <g className="dq-door" style={{ transform: isDoorOpen ? "scaleX(0.14)" : "none" }}>
          <rect x="102" y="122" width="36" height="58" rx="4" fill={fill("plank")} />
          <path d="M111 123v56M120 123v56M129 123v56" stroke="#4d2f1a" strokeOpacity="0.7" strokeWidth="2" />
          <path d="M103 133h26M103 168h26" stroke="#3b4a75" strokeWidth="4" strokeLinecap="round" />
          <circle cx="120" cy="145" r="7" fill={fill("window")} stroke="#4d2f1a" strokeWidth="2.6" />
          <circle cx="133" cy="154" r="2.8" fill="#ffcf3f" />
        </g>

        {/* Porch */}
        <path d="M84 108L120 74l36 34z" fill={fill("wood")} />
        <path d="M98 104l22-21 22 21z" fill="#7a4e2c" />
        <circle cx="120" cy="96" r="6" fill={fill("window")} stroke="#5f3b21" strokeWidth="2.4" />
        <path d="M76 111L120 69l44 42" stroke="#a83626" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <path d="M77 107L120 66" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
        <rect x="82" y="110" width="8" height="72" rx="3" fill={fill("wood")} />
        <rect x="150" y="110" width="8" height="72" rx="3" fill={fill("wood")} />
        <Lantern x={95} y={118} />
        <Lantern x={145} y={118} />

        {/* Steps */}
        <rect x="80" y="178" width="80" height="9" rx="4" fill={fill("stone")} />
        <rect x="72" y="185" width="96" height="10" rx="4.5" fill={fill("stone")} />
        <path d="M80 188h72M88 181h58" stroke="#fff" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="120" cy="190" rx="44" ry="15" fill={fill("glow")} style={{ opacity: isDoorOpen ? 1 : 0.35, transition: "opacity 320ms" }} />

        {/* Firewood on one side, a barrel and pumpkins on the other */}
        {WOODPILE.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="6.4" fill="#7a4e2c" />
            <circle cx={x} cy={y} r="4.6" fill="#e6bd8a" />
            <circle cx={x} cy={y} r="2" fill="#b98452" />
          </g>
        ))}
        <rect x="5" y="156" width="20" height="27" rx="6" fill={fill("wood")} />
        <path d="M5 164h20M5 175h20" stroke="#3b4a75" strokeWidth="2.8" />
        <ellipse cx="15" cy="157" rx="9" ry="3" fill="#4cc9ff" />
        {[[34, 183, 8.5], [48, 186, 6]].map(([x, y, r]) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 0.82} fill={fill("orange")} />
            <path d={`M${x} ${y - r * 0.8}v${r * 1.6}M${x - r * 0.5} ${y - r * 0.65}q-2 ${r * 0.65} 0 ${r * 1.3}M${x + r * 0.5} ${y - r * 0.65}q2 ${r * 0.65} 0 ${r * 1.3}`} stroke="#c4560c" strokeOpacity="0.6" strokeWidth="1.5" fill="none" />
            <path d={`M${x} ${y - r * 0.8}l1.5-4`} stroke="#2f9a63" strokeWidth="3" strokeLinecap="round" />
          </g>
        ))}
      </svg>
    </div>
  );
});
