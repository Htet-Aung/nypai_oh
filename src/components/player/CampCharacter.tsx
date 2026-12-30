import { useEffect, useRef, useState } from "react";
import { getAnimal } from "@/components/player/crew/crew";
import { CrewAnimal } from "@/components/player/crew/CrewAnimal";
import { ClayIcon, type ClayIconName } from "@/components/quest/ClayIcons";

const SIZE = 124;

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

/** Who lives at the camp: an animal, or just the icon of a booth without one. Moves only while isActive. */
export function CampCharacter({ name, isActive }: { name: ClayIconName; isActive: boolean }) {
  const animal = getAnimal(name);
  return animal ? <CrewAnimal name={animal} size={SIZE} isStill={!isActive} /> : <ClayIcon name={name} size={SIZE} />;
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
