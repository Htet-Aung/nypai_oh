"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IntroOwl, type IntroStage } from "@/components/player/IntroOwl";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { formatClockTime } from "@/components/ui/format";
import type { QuestStateDTO } from "@/types/api";

const SEEN_KEY = "dq_map_intro_seen";
/** Clear space around the part being shown, and between that and the card. */
const FOCUS_PAD = 4;
const CARD_GAP = 20;

/** Covers phones that block storage, for as long as the app stays open. */
const seenPlayers = new Set<string>();

function hasSeenIntro(playerId: string): boolean {
  try {
    return seenPlayers.has(playerId) || window.localStorage.getItem(SEEN_KEY) === playerId;
  } catch {
    return false;
  }
}

/** Open for a player who has not answered anything yet, until they finish or skip it once. */
export function useMapIntro(state: QuestStateDTO | null, isMapShown: boolean) {
  const [doneFor, setDoneFor] = useState<string | null>(null);
  const player = state?.player;
  const isOpen =
    isMapShown &&
    player?.runStatus === "running" &&
    state?.session.status === "active" &&
    player.seededSolvedCount === 0 &&
    state.assignments.length > 0 &&
    state.assignments.every((a) => a.attemptCount === 0) &&
    doneFor !== player.id &&
    !hasSeenIntro(player.id);

  const playerId = player?.id;
  const close = useCallback(() => {
    if (!playerId) return;
    seenPlayers.add(playerId);
    try {
      window.localStorage.setItem(SEEN_KEY, playerId);
    } catch {
      // Remembered in memory instead.
    }
    setDoneFor(playerId);
  }, [playerId]);

  return { isOpen, close };
}

/**
 * A short tour of the map page, told by the owl. It blurs and dims everything except the part being
 * explained. Parts are marked with `data-intro` where they are drawn. Being a modal dialog, it also
 * keeps taps and the keyboard away from the page behind it.
 */
export function MapIntro({
  nickname,
  returnRoomLocation,
  returnByAt,
  onFlipCard,
  onClose,
}: {
  nickname: string;
  returnRoomLocation: string;
  returnByAt: number | null;
  /** Turns the prize card over while the tour talks about its back. */
  onFlipCard: (isFlipped: boolean) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const owlSlotRef = useRef<HTMLSpanElement | null>(null);
  const [step, setStep] = useState(0);
  /** The owl flies in, says hello, takes its place on the card, and flies to the map at the end. */
  const [hasOwl] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [stage, setStage] = useState<IntroStage>(hasOwl ? "hello" : "tour");
  const isFlying = stage === "hello";
  const isLeaving = stage === "leaving";
  const openCard = useCallback(() => setStage((now) => (now === "hello" ? "tour" : now)), []);
  /** The page as it was before the tour. Short phones are scrolled down to the finish button. */
  const scrolledRef = useRef(0);
  const leave = () => {
    if (!hasOwl) {
      onClose();
      return;
    }
    window.scrollTo({ top: scrolledRef.current, behavior: "instant" as ScrollBehavior });
    onFlipCard(false);
    setStage("leaving");
  };

  const steps: { target: string; title: string; text: string; isCardFlipped?: boolean }[] = [
    {
      target: "camp",
      title: hasOwl ? "This is your map" : `Hi ${nickname}, I'm your guide!`,
      text: "Every camp on this map is a real booth. Go to the booth, then tap its camp to answer a question. Visit them in any order.",
    },
    {
      target: "timer",
      title: "Watch your time",
      text: `When this reaches zero, you can't answer any more. Be back at ${returnRoomLocation}${
        returnByAt ? ` by ${formatClockTime(returnByAt)}` : ""
      }.`,
    },
    {
      target: "prize",
      title: "Win a better prize",
      text: "Clearing booths earns you points. This bar shows what you still need for the next prize.",
    },
    {
      target: "prize",
      isCardFlipped: true,
      title: "Swipe for messages",
      text: "Swipe this card up or down to flip it over. New messages flip it for you, then it turns back by itself.",
    },
    {
      target: "finish",
      title: "Finished early?",
      text: "Tap this to stop your timer and get your Prize Pass. You can't answer more booths after that.",
    },
  ];
  const { target, title, text, isCardFlipped = false } = steps[step];
  const isLast = step === steps.length - 1;

  useEffect(() => {
    onFlipCard(isCardFlipped);
    return () => onFlipCard(false);
  }, [isCardFlipped, onFlipCard]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Otherwise the first button gets it, which is Skip.
    nextRef.current?.focus();
    // A modal blocks taps on the page, but not scrolling it.
    const root = document.documentElement;
    const overflow = root.style.overflow;
    scrolledRef.current = window.scrollY;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
      window.scrollTo({ top: scrolledRef.current, behavior: "instant" as ScrollBehavior });
    };
  }, []);

  // Follows the part being shown, which can still be moving into place when the page opens.
  useEffect(() => {
    const part = document.querySelector<HTMLElement>(`[data-intro="${target}"]`);
    const veil = veilRef.current;
    const card = cardRef.current;
    if (!veil || !card) return;
    if (target !== "camp") part?.scrollIntoView({ block: "nearest", behavior: "instant" as ScrollBehavior });

    let frame = 0;
    let last = "";
    const place = () => {
      frame = window.requestAnimationFrame(place);
      const screen = window.innerHeight;
      const rect = part?.getBoundingClientRect();
      const top = rect ? rect.top - FOCUS_PAD : screen / 2;
      const bottom = rect ? rect.bottom + FOCUS_PAD : screen / 2;
      const left = rect ? rect.left - FOCUS_PAD : 0;
      const right = rect ? rect.right + FOCUS_PAD : 0;
      const height = card.offsetHeight;
      const key = [top, bottom, left, right, height, screen, Number(isFlying)].map(Math.round).join();
      if (key === last) return;
      last = key;
      // Opens up from its middle once the owl has said hello
      const middleX = (left + right) / 2;
      const middleY = (top + bottom) / 2;
      veil.style.setProperty("--focus-top", `${isFlying ? middleY : top}px`);
      veil.style.setProperty("--focus-bottom", `${isFlying ? middleY : bottom}px`);
      veil.style.setProperty("--focus-left", `${isFlying ? middleX : left}px`);
      veil.style.setProperty("--focus-right", `${isFlying ? middleX : right}px`);
      // On the side with more room, and always fully on screen
      const wanted = screen - bottom > top ? bottom + CARD_GAP : top - CARD_GAP - height;
      card.style.top = `${Math.max(12, Math.min(screen - height - 12, wanted))}px`;
    };
    place();
    return () => window.cancelAnimationFrame(frame);
  }, [target, isFlying]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="map-intro-title"
      aria-describedby="map-intro-text"
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      onClickCapture={(event) => {
        // Any tap or key skips the entrance.
        if (!isFlying && !isLeaving) return;
        event.stopPropagation();
        if (isFlying) openCard();
      }}
      className={`dq-intro ${isLeaving ? "dq-intro-over" : ""} fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none touch-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent`}
    >
      <div ref={veilRef} aria-hidden="true" className={`dq-intro-veil ${isFlying ? "dq-intro-veil-closed" : ""}`} />
      <div ref={cardRef} className="dq-intro-box absolute inset-x-0 mx-auto w-full max-w-md px-2.5">
        <div className={`clay p-4 ${isFlying ? "opacity-0" : "dq-intro-card"}`}>
          <div key={step} className="dq-intro-step flex items-start gap-3" aria-live="polite">
            <span ref={owlSlotRef} className="h-16 w-16 shrink-0">
              {hasOwl ? null : <ClayIcon name="owl" size={64} />}
            </span>
            <div className="min-w-0">
              <h2 id="map-intro-title" className="break-words text-xl font-semibold leading-tight text-ink">
                {title}
              </h2>
              <p id="map-intro-text" className="mt-1.5 text-[15px] font-semibold leading-relaxed text-ink-soft">
                {text}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${step + 1} of ${steps.length}`}>
              {steps.map((s, i) => (
                <span key={s.title} className={`h-2 w-2 rounded-full ${i === step ? "bg-gold" : "bg-white/25"}`} />
              ))}
            </span>
            {isLast ? null : (
              <button type="button" onClick={leave} className="btn3d btn3d-ghost px-5">
                Skip
              </button>
            )}
            <button
              type="button"
              ref={nextRef}
              onClick={() => (isLast ? leave() : setStep(step + 1))}
              className="btn3d btn3d-gold min-w-28 px-6"
            >
              {isLast ? "Let's go!" : "Next"}
            </button>
          </div>
        </div>
      </div>
      {hasOwl ? <IntroOwl nickname={nickname} stage={stage} step={step} slotRef={owlSlotRef} onGreeted={openCard} onHome={onClose} /> : null}
    </dialog>
  );
}
