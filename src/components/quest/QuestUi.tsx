"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  OctagonAlert,
  type LucideIcon,
} from "lucide-react";
import { ClayIcon, type ClayIconName } from "@/components/quest/ClayIcons";
import { QuestStage } from "@/components/quest/QuestNav";

/* ---------- Background ---------- */

// Fixed layout (no randomness at render) so server and client markup match.
const PARTICLES: Array<{ left: number; size: number; dur: number; delay: number; dx: number; o: number }> = [
  { left: 6, size: 5, dur: 16, delay: 0, dx: 30, o: 0.55 },
  { left: 14, size: 3, dur: 12, delay: 5, dx: -20, o: 0.7 },
  { left: 23, size: 7, dur: 19, delay: 2, dx: 40, o: 0.4 },
  { left: 31, size: 4, dur: 14, delay: 9, dx: 10, o: 0.6 },
  { left: 42, size: 3, dur: 11, delay: 3, dx: -30, o: 0.75 },
  { left: 51, size: 6, dur: 17, delay: 7, dx: 25, o: 0.45 },
  { left: 60, size: 4, dur: 13, delay: 1, dx: -15, o: 0.6 },
  { left: 68, size: 8, dur: 21, delay: 6, dx: 35, o: 0.35 },
  { left: 77, size: 3, dur: 12, delay: 10, dx: -25, o: 0.7 },
  { left: 85, size: 5, dur: 15, delay: 4, dx: 20, o: 0.55 },
  { left: 93, size: 4, dur: 18, delay: 8, dx: -35, o: 0.5 },
];

export function Particles() {
  return (
    <div className="dq-particles" aria-hidden="true">
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          style={
            {
              left: `${p.left}%`,
              "--s": `${p.size}px`,
              "--d": `${p.dur}s`,
              "--delay": `${p.delay}s`,
              "--dx": `${p.dx}px`,
              "--o": p.o,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Full visitor shell for pages outside /play (the join page). */
export function QuestShell({ children }: { children: ReactNode }) {
  return (
    <div className="dq">
      <Particles />
      <QuestStage>{children}</QuestStage>
    </div>
  );
}

/* ---------- Stagger helper ---------- */

export function rise(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

/* ---------- Notices ---------- */

type Tone = "info" | "warn" | "danger" | "success";

const TONE: Record<Tone, { icon: LucideIcon; ring: string; text: string; iconClass: string; bg: string }> = {
  info: {
    icon: Info,
    ring: "border-[#5673ff]/45",
    text: "text-ink",
    iconClass: "text-sky",
    bg: "bg-[linear-gradient(180deg,rgba(86,115,255,0.22),rgba(86,115,255,0.1))]",
  },
  warn: {
    icon: AlertTriangle,
    ring: "border-amber/60",
    text: "text-[#ffe6b8]",
    iconClass: "text-amber",
    bg: "bg-[linear-gradient(180deg,rgba(255,176,46,0.22),rgba(255,176,46,0.08))]",
  },
  danger: {
    icon: OctagonAlert,
    ring: "border-coral/60",
    text: "text-[#ffd6df]",
    iconClass: "text-coral",
    bg: "bg-[linear-gradient(180deg,rgba(255,93,125,0.24),rgba(255,93,125,0.08))]",
  },
  success: {
    icon: CheckCircle2,
    ring: "border-mint/60",
    text: "text-[#d2ffef]",
    iconClass: "text-mint",
    bg: "bg-[linear-gradient(180deg,rgba(62,224,161,0.22),rgba(62,224,161,0.07))]",
  },
};

export function Notice({
  tone = "info",
  title,
  children,
  className = "",
  icon,
  role,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  icon?: LucideIcon;
  role?: "alert" | "status";
}) {
  const t = TONE[tone];
  const Icon = icon ?? t.icon;
  return (
    <div
      role={role}
      className={`flex items-start gap-3 rounded-[20px] border px-4 py-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${t.ring} ${t.bg} ${t.text} ${className}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${t.iconClass}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-snug">
        {title ? <p className="font-display text-[15px] font-semibold text-ink">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5" : ""}>{children}</div> : null}
      </div>
    </div>
  );
}

/* ---------- Full-screen states (loading / error) ---------- */

export function CenterState({
  icon = "owl",
  title,
  children,
  actions,
  loading = false,
}: {
  icon?: ClayIconName;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  loading?: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <div className="clay dq-rise w-full p-7" style={rise(0)}>
        <div className="dq-float mx-auto w-fit" style={{ "--r": "3deg" } as CSSProperties}>
          <ClayIcon name={icon} size={92} />
        </div>
        <h1 className="mt-3 text-2xl font-semibold text-ink">{title}</h1>
        {children ? <div className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</div> : null}
        {loading ? (
          <Loader2 className="mx-auto mt-5 h-6 w-6 animate-spin text-gold" aria-hidden="true" />
        ) : null}
        {actions ? <div className="mt-6 flex flex-col gap-3">{actions}</div> : null}
      </div>
    </main>
  );
}

/* ---------- Count-up number ---------- */

export function useCountUp(target: number, durationMs = 900): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    fromRef.current = target;
    if (from === target) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}

/** Counts from 0 on mount (for celebration screens). */
export function CountUpFromZero({ value, className }: { value: number; className?: string }) {
  const [target, setTarget] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setTarget(value), 250);
    return () => window.clearTimeout(id);
  }, [value]);
  const shown = useCountUp(target, 1300);
  return <span className={className}>{shown}</span>;
}

/* ---------- Stars (quality → 0-3 stars) ---------- */

export function starsForQuality(quality: number): number {
  if (quality >= 0.9) return 3;
  if (quality >= 0.6) return 2;
  if (quality > 0) return 1;
  return 0;
}

export function StarRating({ stars, size = 40 }: { stars: number; size?: number }) {
  return (
    <div className="flex items-end justify-center gap-1" aria-label={`${stars} of 3 stars`} role="img">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`dq-stamp ${i === 1 ? "-translate-y-2" : ""} ${i < stars ? "" : "opacity-25 grayscale"}`}
          style={{ "--delay": `${i * 160 + 150}ms`, "--rot": `${(i - 1) * 8}deg` } as CSSProperties}
        >
          <ClayIcon name="star" size={i === 1 ? size * 1.25 : size} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Confetti burst ---------- */

const CONFETTI_COLORS = ["#ffcf3f", "#ff5d7d", "#3ee0a1", "#4cc9ff", "#8f7cff", "#ffffff"];

export function Confetti({ count = 34 }: { count?: number }) {
  // Deterministic spread so markup is stable.
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const dist = 140 + ((i * 53) % 130);
    return {
      dx: `${Math.round(Math.cos(angle) * dist)}px`,
      dy: `${Math.round(Math.sin(angle) * dist * 0.8 + 120)}px`,
      spin: `${(i % 2 ? 1 : -1) * (360 + ((i * 47) % 360))}deg`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: `${(i % 6) * 0.03}s`,
      t: `${1.2 + (i % 5) * 0.15}s`,
      w: i % 3 === 0 ? 10 : 7,
      h: i % 3 === 0 ? 5 : 11,
      round: i % 4 === 0,
    };
  });

  return (
    <div className="dq-confetti pointer-events-none absolute left-1/2 top-24 z-20" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          className="absolute block opacity-0"
          style={
            {
              width: p.w,
              height: p.h,
              background: p.color,
              borderRadius: p.round ? 999 : 2,
              "--dx": p.dx,
              "--dy": p.dy,
              "--spin": p.spin,
              "--delay": p.delay,
              "--t": p.t,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ---------- Countdown ring ---------- */

export function RingProgress({
  value,
  size = 38,
  stroke = 4.5,
  color = "#ffcf3f",
  track = "rgba(255,255,255,0.12)",
  children,
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 300ms linear, stroke 300ms ease", filter: `drop-shadow(0 0 4px ${color})` }}
        />
      </svg>
      {children ? <span className="absolute inset-0 grid place-items-center">{children}</span> : null}
    </span>
  );
}

/* ---------- Section heading ---------- */

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-1">
      <h2 className="text-lg font-semibold text-ink">{children}</h2>
      {aside ? <div className="text-xs font-bold text-ink-muted">{aside}</div> : null}
    </div>
  );
}
