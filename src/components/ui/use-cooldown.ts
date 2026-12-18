"use client";

import { useEffect, useState } from "react";

export function useCooldownSeconds(cooldownUntilMs: number | null): number {
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!cooldownUntilMs) return 0;
    return Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!cooldownUntilMs) {
      setRemainingSec(0);
      return;
    }

    const update = () => {
      const rem = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
      setRemainingSec(rem);
    };

    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [cooldownUntilMs]);

  return remainingSec;
}
