export type PartySfxKind = "survive" | "eliminated" | "unmask" | "champion" | "tick";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(
    gainPeak,
    ctx.currentTime + startOffsetSec + 0.015
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffsetSec + durationSec
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

export function playPartySfx(kind: PartySfxKind): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (kind === "survive") {
      playTone(ctx, 523.25, 0, 0.14, "triangle", 0.16);
      playTone(ctx, 659.25, 0.11, 0.16, "triangle", 0.18);
      playTone(ctx, 783.99, 0.22, 0.28, "triangle", 0.2);
      return;
    }

    if (kind === "eliminated") {
      playTone(ctx, 293.66, 0, 0.18, "sawtooth", 0.08);
      playTone(ctx, 220.0, 0.14, 0.24, "sawtooth", 0.08);
      playTone(ctx, 146.83, 0.28, 0.34, "sawtooth", 0.09);
      return;
    }

    if (kind === "unmask") {
      playTone(ctx, 392.0, 0, 0.12, "triangle", 0.14);
      playTone(ctx, 493.88, 0.1, 0.12, "triangle", 0.14);
      playTone(ctx, 587.33, 0.2, 0.16, "triangle", 0.16);
      playTone(ctx, 783.99, 0.34, 0.42, "triangle", 0.2);
      return;
    }

    if (kind === "champion") {
      playTone(ctx, 523.25, 0, 0.13, "triangle", 0.16);
      playTone(ctx, 659.25, 0.1, 0.13, "triangle", 0.16);
      playTone(ctx, 783.99, 0.2, 0.16, "triangle", 0.18);
      playTone(ctx, 1046.5, 0.32, 0.48, "triangle", 0.22);
      return;
    }

    playTone(ctx, 880, 0, 0.05, "sine", 0.08);
  } catch {
    // Ignore audio errors on muted or unsupported devices.
  }
}
