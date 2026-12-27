import { useEffect, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { ClayIcon, type ClayIconName } from "@/components/quest/ClayIcons";

/*
 * The booth's character at its camp, moving in its own way. The moving part is always a separate
 * element, so the browser slides a finished picture around instead of redrawing it.
 */

const SIZE = 124;
const COIN_VIEWS = "/camps/coin-flip.webp";

function Layer({ name, layer, className = "" }: { name: ClayIconName; layer: "still" | "moving"; className?: string }) {
  return (
    <span className={`absolute inset-0 block ${className}`}>
      <ClayIcon name={name} size={SIZE} layer={layer} />
    </span>
  );
}

/** The top coin. Its picture holds 36 views of the 3D coin through half a turn, which looks the same as the other half. */
function TossedCoin() {
  return (
    <span className="dq-coin absolute inset-0 block">
      {/* The part of the icon that the views were taken of */}
      <span
        className="dq-coin-views absolute block bg-[length:1800%_200%]"
        style={{ left: "32.19%", top: "18.59%", width: "56.25%", height: "56.25%", backgroundImage: `url(${COIN_VIEWS})` }}
      />
    </span>
  );
}

function Sparkle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="dq-twinkle absolute"
      style={{ left: x, top: y, width: size, height: size, "--delay": `${delay}s` } as CSSProperties}
    >
      <path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" fill="#fffbe0" />
    </svg>
  );
}

/** Whether an element is at least partly on screen, and whether all of it is. */
export function useOnScreen<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [state, setState] = useState({ isOnScreen: false, isFullyOnScreen: false });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setState({ isOnScreen: entry.isIntersecting, isFullyOnScreen: entry.intersectionRatio >= 0.97 }),
      { threshold: [0, 0.97] }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, ...state };
}

/** Moves only while isActive, so camps that are scrolled away cost nothing. */
export function CampCharacter({ name, isActive }: { name: ClayIconName; isActive: boolean }) {
  // Ready before the camp comes into view, or its coin would be missing at first
  if (name === "coins") preload(COIN_VIEWS, { as: "image" });
  if (!isActive) return <ClayIcon name={name} size={SIZE} />;
  const still = <Layer name={name} layer="still" />;
  const moving = (className: string) => <Layer name={name} layer="moving" className={className} />;
  return (
    <span className="relative block" style={{ width: SIZE, height: SIZE }}>
      {name === "robot" ? (
        <>
          {still}
          <span className="dq-look absolute inset-0 block">{moving("dq-blink")}</span>
        </>
      ) : name === "compass" ? (
        <>
          {still}
          {moving("dq-needle")}
        </>
      ) : name === "coins" ? (
        <>
          {still}
          <TossedCoin />
          <Sparkle x={98} y={20} size={18} delay={0} />
          <Sparkle x={14} y={52} size={14} delay={-1.6} />
          <Sparkle x={48} y={14} size={12} delay={-3} />
        </>
      ) : name === "rocket" ? (
        <>
          <span className="dq-puff left-[44px]" />
          <span className="dq-puff left-[58px] [animation-delay:-0.7s]" />
          <span className="dq-hover absolute inset-0 block">
            {moving("dq-thrust")}
            {still}
          </span>
        </>
      ) : name === "cloud" ? (
        <span className="dq-drift absolute inset-0 block">{still}</span>
      ) : (
        still
      )}
    </span>
  );
}

/** Security camera on the light pole at the Cyber camp, sweeping from side to side. */
export function SecurityCamera({ isMirrored, isActive }: { isMirrored: boolean; isActive: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute top-[30px] block h-0 w-0 ${isMirrored ? "-scale-x-100" : ""}`}
      style={{ left: isMirrored ? 36 : 190 }}
    >
      <span className={`${isActive ? "dq-scan" : ""} absolute -left-[10px] -top-[12px] block h-10 w-[120px]`}>
        <svg viewBox="0 0 120 40" className="block h-10 w-[120px] max-w-none overflow-visible">
          <defs>
            <linearGradient id="dq-cam-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ff9db0" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ff9db0" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M46 14l72-24v52L46 18z" fill="url(#dq-cam-beam)" />
          <rect x="4" y="6" width="38" height="19" rx="6" fill="url(#dq-c-steel)" />
          <path d="M2 6c0-3 2-5 5-5h38c3 0 5 2 5 5v2H2z" fill="#5b4bc4" />
          <path d="M8 3.5h30" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="39" y="8.5" width="9" height="14" rx="3" fill="#1b2553" />
          <circle cx="45" cy="15.5" r="4" fill="#4cc9ff" />
          <circle cx="44" cy="14" r="1.3" fill="#fff" />
        </svg>
        <span className={`${isActive ? "dq-led" : ""} absolute left-[10px] top-[14px] h-[6px] w-[6px] rounded-full bg-[#ff3b5c] shadow-[0_0_7px_2px_rgba(255,59,92,0.8)]`} />
      </span>
      <span className="absolute -left-[6px] -top-[4px] h-3 w-3 rounded-full border-2 border-[#5f3b21] bg-[#c8935f]" />
    </span>
  );
}
