/*
 * Shakes the phone itself. Works on Android. iPhones don't let websites do this, so nothing happens there. A motor is
 * only on or off, so longer bursts with shorter breaks feel stronger, and anything under about 15 milliseconds can't
 * be felt.
 */

/** Bursts and breaks in milliseconds. Replaces whatever is still going on. */
export function vibrate(pattern: number[]) {
  // Missing on iPhones
  if (!("vibrate" in navigator) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate(pattern);
}

export const stopVibrating = () => vibrate([]);

/** Bursts at set moments, all in milliseconds from now. Each ends with a burst, before the next one starts. */
function vibrateAt(...cues: [at: number, ...bursts: number[]][]) {
  const pattern = [0];
  let ms = 0;
  for (const [at, ...bursts] of cues) {
    pattern.push(Math.max(0, at - ms), ...bursts);
    ms = Math.max(ms, at) + bursts.reduce((sum, part) => sum + part, 0);
  }
  vibrate(pattern);
}

/** The camp is cleared: ta-da-daa, and the confetti rains down. */
export const vibrateForSolved = () => vibrateAt([0, 45, 70, 45, 70, 190], [560, 26, 60, 22, 85, 20, 110, 18, 140, 16, 170, 15]);

/** Back on the map, the camp's icon jumps for joy and lands twice. Matches dq-cheer in quest-theme.css. */
export const vibrateForCheer = () => vibrateAt([700, 25], [1270, 90], [1650, 40]);

/** The new cup lands on the page. */
export const vibrateForCupLanding = () => vibrateAt([0, 80, 60, 25]);

/** The old cup shows, winds up faster and faster, the new one bursts out, and its spin dies down. */
export function vibrateForCup({ shows, windsUp, pops }: { shows: number; windsUp: number; pops: number }) {
  vibrateAt(
    [shows, 20],
    [windsUp, 16, 84, 20, 66, 26, 50, 32, 36, 40, 24, 50, 14, 60, 14, 80],
    [pops, 280],
    [pops + 340, 40, 50, 34, 70, 28, 95, 22, 125, 18, 160, 15]
  );
}
