import { createContext } from "react";

/** How far the prize card is turned, in degrees. Read every frame, so it stays out of React's state. */
export interface FlipAngle {
  value: number;
  set: (degrees: number) => void;
  /** Calls back at once and on every change. */
  subscribe: (listener: (degrees: number) => void) => () => void;
}

export function createFlipAngle(): FlipAngle {
  const listeners = new Set<(degrees: number) => void>();
  const angle: FlipAngle = {
    value: 0,
    set(degrees) {
      angle.value = degrees;
      listeners.forEach((listener) => listener(degrees));
    },
    subscribe(listener) {
      listeners.add(listener);
      listener(angle.value);
      return () => void listeners.delete(listener);
    },
  };
  return angle;
}

export const FlipAngleContext = createContext<FlipAngle | null>(null);
