"use client";

import { useEffect, useState } from "react";
import { ClayIcon } from "@/components/quest/ClayIcons";

/*
 * The first time a browser paints the cards of a question page it needs a moment to prepare, and the entrance of the
 * camp would stop for that. So one of each is painted on the map page already, too faint to see, before the owl sets off.
 */

const STAYS_MS = 1300;
/** Once is enough for as long as the app is open. */
let isWarm = false;

export function CardWarmUp() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    if (isWarm) return;
    let timer = window.setTimeout(() => {
      isWarm = true;
      setIsShown(true);
      timer = window.setTimeout(() => setIsShown(false), STAYS_MS);
    }, 100);
    return () => window.clearTimeout(timer);
  }, []);
  if (!isShown) return null;
  return (
    <div aria-hidden="true" className="dq-crew-page pointer-events-none !fixed inset-0 z-[57] overflow-hidden opacity-[0.011]">
      <div className="mx-auto max-w-md space-y-4 px-2.5 pt-40">
        <div className="dq-rise flex justify-center">
          <span className="pill">
            <ClayIcon name="star" size={16} />
            <span className="text-gold">100</span>
          </span>
        </div>
        <p className="dq-booth-text dq-rise text-center text-[28px] font-bold leading-tight text-ink">Camp</p>
        <div className="dq-rise flex items-end gap-2">
          <ClayIcon name="owl" size={56} />
          <div className="bubble-guide px-4 py-3.5 text-[15px] font-semibold">Clue</div>
        </div>
        <div className="clay dq-rise !mt-10 space-y-4 p-4 pb-5">
          <p className="dq-sign dq-question-sign block font-display text-xl font-semibold leading-snug">Question</p>
          <div className="clay-field text-[16px] font-semibold">Answer</div>
          <div className="track track-gold h-3">
            <i style={{ width: "40%" }} />
          </div>
          <p className="btn3d btn3d-gold w-full text-lg">Send</p>
        </div>
        <div className="clay dq-rise flex items-center gap-3 px-4 py-3 font-display text-base font-semibold">
          <ClayIcon name="owl" size={44} /> Hint
        </div>
      </div>
    </div>
  );
}
