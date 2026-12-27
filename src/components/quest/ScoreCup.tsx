"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { Body, Frame, Gloss, type Shade } from "@/components/quest/ClayIcons";

export type CupTone = "gold" | "silver" | "bronze" | "empty";

interface Metal {
  body: Shade;
  edge: string;
  /** Lines and shadows on the metal */
  deep: string;
  shine: string;
  text: string;
}

const METALS: Record<CupTone, Metal> = {
  gold: { body: { light: "#fff8cf", base: "#ffcb3d", dark: "#cf7f00" }, edge: "#eda417", deep: "#a86200", shine: "#fff3b0", text: "#3a2300" },
  silver: { body: { light: "#ffffff", base: "#d3dcef", dark: "#7685aa" }, edge: "#a3b1cf", deep: "#62719a", shine: "#ffffff", text: "#18213f" },
  bronze: { body: { light: "#ffdcbb", base: "#e0955c", dark: "#8c4a20" }, edge: "#b86a34", deep: "#7a3d18", shine: "#ffd2a8", text: "#2b1004" },
  empty: { body: { light: "#6f83c4", base: "#3f5194", dark: "#212d5e" }, edge: "#4c5f9f", deep: "#26336b", shine: "#8fa1dc", text: "#ffffff" },
};

const BASE_BLUE: Shade = { light: "#c4d0ff", base: "#5673ff", dark: "#24359e" };
const STAR = "M0-4 1.2-1.4 4-1.1 1.9.8 2.5 3.6 0 2.1-2.5 3.6-1.9.8-4-1.1-1.2-1.4z";

/** Draws its children twice, the second time mirrored, for handles and wings. */
function BothSides({ children }: { children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform="matrix(-1 0 0 1 64 0)">{children}</g>
    </>
  );
}

/** Petals hugging the bottom of the bowl. */
function Petals({ metal, fill }: { metal: Metal; fill: string }) {
  return (
    <g fill={fill} stroke={metal.deep} strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round">
      <path d="M31 43.5C22 42.5 16.6 37 15.6 30.5 21.5 31.5 27 36 31 43.5z" />
      <path d="M33 43.5C42 42.5 47.4 37 48.4 30.5 42.5 31.5 37 36 33 43.5z" />
      <path d="M32 44C27.4 40.5 25.4 36.2 26 32 30 33 31.4 34.4 32 35.4 32.6 34.4 34 33 38 32 38.6 36.2 36.6 40.5 32 44z" />
    </g>
  );
}

/** A simple cup. Everybody starts with it bare and colourless; winning bronze adds the engraving. */
function PlainCup({ metal, cup, base, trim, isBare }: { metal: Metal; cup: string; base: string; trim: string; isBare: boolean }) {
  return (
    <>
      <BothSides>
        <path d="M13 14H6.5c0 9 4 15 11 16.5" fill="none" stroke={metal.edge} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </BothSides>
      <path d="M28 40h8l1.5 8.5h-11z" fill={metal.edge} />
      <rect x="19" y="47" width="26" height="9" rx="4" fill={base} />
      <path d="M12 9.5h40V20c0 13-8.4 22-20 22S12 33 12 20z" fill={cup} />
      {isBare ? null : (
        <>
          <path d="M13.6 29.4c5 3.2 11 4.8 18.4 4.8s13.4-1.6 18.4-4.8c-1 2.7-2.3 5-4 6.9-4 1.8-8.7 2.7-14.4 2.7s-10.4-.9-14.4-2.7c-1.7-1.9-3-4.2-4-6.9z" fill={trim} stroke={metal.deep} strokeOpacity="0.5" strokeWidth="0.8" strokeLinejoin="round" />
          <rect x="26.5" y="41.4" width="11" height="3.2" rx="1.6" fill={trim} stroke={metal.deep} strokeOpacity="0.4" strokeWidth="0.6" />
          <path d={STAR} transform="translate(32 51.6) scale(0.72)" fill={metal.shine} />
        </>
      )}
      <rect x="10" y="7" width="44" height="5.6" rx="2.8" fill={isBare ? metal.edge : trim} />
      <path d="M13.5 8.9h25" stroke={metal.shine} strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

/** Curled handles, a petalled bowl and a stepped base with a star. */
function SilverCup({ metal, cup, base, trim }: { metal: Metal; cup: string; base: string; trim: string }) {
  return (
    <>
      <BothSides>
        <path
          d="M14 12.5C8 8.5 2.6 11.5 3.4 17.5 4.2 24 9 29 17 31.5M9 18.2a2.6 2.6 0 1 1-2.8-2.6"
          fill="none"
          stroke={metal.edge}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path d="M5.2 14.6C5.6 12.4 8 11.6 10.4 12.6" fill="none" stroke={metal.shine} strokeOpacity="0.85" strokeWidth="1" strokeLinecap="round" />
      </BothSides>
      <path d="M29 42h6l2.4 6.4H26.6z" fill={metal.edge} />
      <rect x="27" y="42.2" width="10" height="3.4" rx="1.7" fill={trim} stroke={metal.deep} strokeOpacity="0.4" strokeWidth="0.6" />
      <rect x="21.5" y="46.6" width="21" height="4.6" rx="2" fill={trim} />
      <rect x="17" y="49.6" width="30" height="8.4" rx="3.4" fill={base} />
      <path d="M12 8h40v11.5C52 33.5 43.6 43.5 32 43.5S12 33.5 12 19.5z" fill={cup} />
      <Petals metal={metal} fill={trim} />
      <rect x="9.5" y="4.4" width="45" height="5.6" rx="2.8" fill={trim} />
      <path d="M12.6 11.6h38.8" stroke={metal.deep} strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M13 6.2h26" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
      <path d={STAR} transform="translate(32 53.9) scale(0.8)" fill="#fff" />
    </>
  );
}

/** Wings, a jewelled crown on the rim and a three-step base. */
function GoldCup({ metal, cup, base, trim, ruby }: { metal: Metal; cup: string; base: string; trim: string; ruby: string }) {
  return (
    <>
      <BothSides>
        <g fill={trim} stroke={metal.deep} strokeOpacity="0.6" strokeWidth="0.8" strokeLinejoin="round">
          <path d="M18 35.5C12.4 36 8.4 33.8 6.4 30c4 .8 7.4.2 11-2z" />
          <path d="M17.4 31C10.4 31.4 5 28 3 22.4c5 1.6 9.6 1.4 14-.6z" />
          <path d="M17 26C8.4 25.6 2 20.4.8 10.6 5 15.6 10.6 17 17 15.4z" />
        </g>
        <path d="M3.4 15.4C6 19 10 21 14.6 21.4" fill="none" stroke={metal.shine} strokeOpacity="0.9" strokeWidth="1.1" strokeLinecap="round" />
      </BothSides>
      <path d="M29 42.4h6l2.4 5H26.6z" fill={metal.edge} />
      <rect x="22.5" y="46" width="19" height="4" rx="1.9" fill={trim} />
      <rect x="18.5" y="48.6" width="27" height="6" rx="2.4" fill={base} />
      <rect x="15.5" y="53.2" width="33" height="5.2" rx="2.4" fill={trim} />
      <path d="M17 55h20" stroke="#fff" strokeOpacity="0.8" strokeWidth="1" strokeLinecap="round" />
      {/* The crown stands behind the rim */}
      <path d="M14.6 14 13 4.6l7.6 4.2L25.6 3l3 5L32 1.6 35.4 8l3-5 5 5.8L51 4.6 49.4 14z" fill={trim} stroke={metal.deep} strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M13.5 12.5h37v8C50.5 34 42.8 43.5 32 43.5S13.5 34 13.5 20.5z" fill={cup} />
      <Petals metal={metal} fill={trim} />
      <rect x="11.5" y="9.6" width="41" height="5" rx="2.5" fill={trim} stroke={metal.deep} strokeOpacity="0.35" strokeWidth="0.6" />
      <path d="M14.6 11.2h11" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.2" strokeLinecap="round" />
      {/* Real balls on the 3D cup (see cup-model.ts) */}
      <circle data-ball cx="13" cy="4.6" r="1.7" fill="#5673ff" />
      <circle data-ball cx="51" cy="4.6" r="1.7" fill="#5673ff" />
      <circle cx="32" cy="2.6" r="2.1" fill={ruby} />
      <circle cx="32" cy="12.1" r="1.9" fill={ruby} />
      <path d="M32 40.2l3 3.2-3 3.4-3-3.4z" fill={ruby} stroke={metal.deep} strokeOpacity="0.6" strokeWidth="0.7" />
      <path d={STAR} transform="translate(32 51.7) scale(0.62)" fill="#fff3b0" />
    </>
  );
}

/** Four little glints that take turns. */
function Glints() {
  return (
    <g fill="#fff">
      {[
        [48, 11, 0.62, 0],
        [17.5, 34, 0.5, -1.2],
        [7, 13.5, 0.42, -2.4],
        [43, 54.6, 0.42, -3.4],
      ].map(([x, y, scale, delay]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path className="dq-twinkle" style={{ "--delay": `${delay}s`, transformOrigin: "0 0" } as CSSProperties} d="M0-5Q.6-.6 5 0 .6.6 0 5-.6.6-5 0-.6-.6 0-5z" />
        </g>
      ))}
    </g>
  );
}

const isPlainCup = (tone: CupTone) => tone === "empty" || tone === "bronze";

/** The metalwork without the score or the moving glints. */
function CupArt({ tone, id }: { tone: CupTone; id: string }) {
  const metal = METALS[tone];
  const parts = { metal, cup: `url(#${id}cup)`, base: `url(#${id}base)`, trim: `url(#${id}trim)`, ruby: `url(#${id}ruby)` };
  return (
    <>
      <defs>
        <Body id={`${id}cup`} shade={metal.body} />
        <Body id={`${id}base`} shade={BASE_BLUE} />
        <Body id={`${id}ruby`} shade={{ light: "#ffd0d8", base: "#ff3d63", dark: "#9c0d33" }} />
        <linearGradient id={`${id}trim`} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor={metal.shine} />
          <stop offset="0.5" stopColor={metal.body.base} />
          <stop offset="1" stopColor={metal.edge} />
        </linearGradient>
      </defs>
      {tone === "silver" ? <SilverCup {...parts} /> : tone === "gold" ? <GoldCup {...parts} /> : <PlainCup {...parts} isBare={tone === "empty"} />}
      <Gloss id={`${id}soft`} cx={isPlainCup(tone) ? 17 : 17.5} cy={22} rx={1.8} ry={6} rot={8} o={0.65} />
    </>
  );
}

function CupScore({ tone, score }: { tone: CupTone; score: number }) {
  const digits = String(score);
  return (
    <text
      x="32"
      y={tone === "gold" ? 29 : tone === "empty" ? 30 : 28}
      textAnchor="middle"
      fontSize={digits.length > 3 ? 13 : 16.5}
      fontWeight="700"
      fill={METALS[tone].text}
      style={{ fontFamily: "var(--font-display)" }}
    >
      {digits}
    </text>
  );
}

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, "");

/** A trophy with the score in its bowl. Every rank has its own design, each grander than the last. */
export function ScoreCup({ tone, score, size }: { tone: CupTone; score: number; size: number }) {
  const id = useSvgId();
  return (
    <Frame size={size} ids={{ soft: `${id}soft`, ground: `${id}ground` }}>
      <CupArt tone={tone} id={id} />
      <CupScore tone={tone} score={score} />
      {tone === "gold" ? <Glints /> : null}
    </Frame>
  );
}
