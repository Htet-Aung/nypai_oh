"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, Loader2, Sparkles } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { playerFetch } from "@/lib/auth/player-client";
import type {
  AiHintMessageDTO,
  AiHintThreadDTO,
  AskAiHintResponseDTO,
} from "@/types/api";

export interface AiHintDrawerProps {
  assignmentId: string;
  courseCode: string;
  boothTitle: string;
  usedAiHintInitial: boolean;
  disabled?: boolean;
  isSolved?: boolean;
  onHintUnlocked?: (aiAssistedCluesCount: number) => void;
}

const QUICK_PROMPTS = [
  "What should I look for at this booth?",
  "What is a good question to ask the booth helper?",
  "Give me a small nudge without spoiling the answer.",
] as const;

export function AiHintDrawer({
  assignmentId,
  courseCode,
  boothTitle,
  usedAiHintInitial,
  disabled: disabledProp = false,
  isSolved = false,
  onHintUnlocked,
}: AiHintDrawerProps) {
  const disabled = disabledProp || isSolved;
  const [isOpen, setIsOpen] = useState(false);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [unlocked, setUnlocked] = useState(usedAiHintInitial);
  const [confirmedUnlock, setConfirmedUnlock] = useState(usedAiHintInitial);
  const [messages, setMessages] = useState<AiHintMessageDTO[]>([]);
  const [remainingOnQuestion, setRemainingOnQuestion] = useState<number>(5);
  const [remainingForPlayer, setRemainingForPlayer] = useState<number>(20);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [cooldownSecondsLeft, setCooldownSecondsLeft] = useState(0);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (usedAiHintInitial) {
      setUnlocked(true);
      setConfirmedUnlock(true);
    }
  }, [usedAiHintInitial]);

  useEffect(() => {
    if (!cooldownUntilMs) {
      setCooldownSecondsLeft(0);
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.ceil((cooldownUntilMs - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownUntilMs(null);
        setCooldownSecondsLeft(0);
      } else {
        setCooldownSecondsLeft(remaining);
      }
    };

    updateCountdown();
    const interval = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(interval);
  }, [cooldownUntilMs]);

  const loadThread = useCallback(async () => {
    setIsLoadingThread(true);
    setErrorMessage(null);
    const res = await playerFetch<AiHintThreadDTO>(
      `/api/questions/${encodeURIComponent(assignmentId)}/hints`
    );
    setIsLoadingThread(false);

    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }

    setUnlocked(res.data.unlocked);
    if (res.data.unlocked) {
      setConfirmedUnlock(true);
    }
    setMessages(res.data.messages);
    setRemainingOnQuestion(res.data.remainingMessagesOnQuestion);
    setRemainingForPlayer(res.data.remainingMessagesForPlayer);
  }, [assignmentId]);

  useEffect(() => {
    if (isOpen) {
      void loadThread();
    }
  }, [isOpen, loadThread]);

  useEffect(() => {
    if (isOpen && messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isOpen, messages.length]);

  const sendHintMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending || disabled || cooldownSecondsLeft > 0) {
      return;
    }

    setIsSending(true);
    setErrorMessage(null);

    const res = await playerFetch<AskAiHintResponseDTO>(
      `/api/questions/${encodeURIComponent(assignmentId)}/hints`,
      {
        method: "POST",
        body: JSON.stringify({
          message: trimmed,
          confirmUnlock: !unlocked ? confirmedUnlock : undefined,
        }),
      }
    );

    setIsSending(false);

    if (!res.ok) {
      if (res.error.code === "COOLDOWN_ACTIVE" && res.error.retryAfterMs) {
        setCooldownUntilMs(Date.now() + res.error.retryAfterMs);
      }
      if (res.error.code === "CONFIRMATION_REQUIRED") {
        setConfirmedUnlock(false);
      }
      setErrorMessage(res.error.message);
      return;
    }

    const wasUnlocked = unlocked;
    setUnlocked(true);
    setConfirmedUnlock(true);
    setMessages(res.data.messages);
    setRemainingOnQuestion(res.data.remainingMessagesOnQuestion);
    setRemainingForPlayer(res.data.remainingMessagesForPlayer);
    setDraft("");
    setCooldownUntilMs(Date.now() + 4_000);

    if (!wasUnlocked) {
      onHintUnlocked?.(res.data.aiAssistedCluesCount);
    }
  };

  const canSend =
    !disabled &&
    !isSending &&
    confirmedUnlock &&
    cooldownSecondsLeft === 0 &&
    remainingOnQuestion > 0 &&
    remainingForPlayer > 0 &&
    draft.trim().length >= 2;

  if (isSolved && !unlocked) {
    return (
      <section aria-label="AI hint helper" className="clay flex min-h-16 items-center gap-3 px-4 py-3">
        <span className="shrink-0 opacity-60 grayscale">
          <ClayIcon name="owl" size={48} />
        </span>
        <p className="text-sm font-bold text-ink-muted">You solved this one, so AI hints are off.</p>
      </section>
    );
  }

  return (
    <section aria-label="AI hint helper" className="clay overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3">
          <span className="relative shrink-0">
            <ClayIcon name="owl" size={48} />
            <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-night-800 bg-royal">
              <Sparkles className="h-2.5 w-2.5 text-white" aria-hidden="true" />
            </span>
          </span>
          <div>
            <p className="font-display text-base font-semibold text-ink">Stuck? Ask the AI guide</p>
            <p className="text-xs font-bold text-ink-muted">
              {isSolved
                ? "Solved, so hints are off. You can still read your chat."
                : unlocked
                ? `Hints on · ${remainingOnQuestion} hints left here`
                : "Gives nudges, never the answer · ×0.85 points here"}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-ink-muted transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="border-t border-white/10 px-4 pb-4 pt-3">
          {isLoadingThread ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm font-bold text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin text-gold" aria-hidden="true" />
              Loading your chat…
            </div>
          ) : !confirmedUnlock ? (
            <div className="dq-rise rounded-[22px] border border-amber/50 bg-[linear-gradient(180deg,rgba(255,176,46,0.2),rgba(255,176,46,0.06))] p-4">
              <p className="font-display text-lg font-semibold text-ink">Turn on hints for this booth?</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-[#ffe6b8]">
                This booth&apos;s points get multiplied by <strong className="text-gold">×0.85</strong>. Extra hints here cost nothing more, and the guide never gives away the answer.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setConfirmedUnlock(true)}
                  className="btn3d btn3d-gold btn3d-sm"
                >
                  Turn on hints
                </button>
                <button type="button" onClick={() => setIsOpen(false)} className="btn3d btn3d-ghost btn3d-sm">
                  I&apos;ll try alone
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wide text-ink-muted">
                <span>
                  {courseCode} · {boothTitle}
                </span>
                <span className="dq-num normal-case">
                  {remainingOnQuestion}/5 here · {remainingForPlayer}/20 total
                </span>
              </div>

              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <div className="flex items-end gap-2">
                    <ClayIcon name="owl" size={32} />
                    <p className="bubble-guide px-3.5 py-2.5 text-sm font-semibold">
                      Hoot! Ask me what to look for, or what to ask the booth helpers.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) =>
                    msg.role === "user" ? (
                      <div key={msg.id} className="flex justify-end">
                        <p className="bubble-me dq-rise max-w-[85%] px-3.5 py-2.5 text-sm font-semibold leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                    ) : (
                      <div key={msg.id} className="flex items-end gap-2">
                        <span className="shrink-0">
                          <ClayIcon name="owl" size={32} />
                        </span>
                        <p className="bubble-guide dq-rise max-w-[85%] px-3.5 py-2.5 text-sm font-semibold leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                    )
                  )
                )}
                {isSending ? (
                  <div className="flex items-end gap-2" aria-live="polite">
                    <ClayIcon name="owl" size={32} />
                    <span className="bubble-guide flex gap-1 px-4 py-3" aria-label="Guide is typing">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-royal-deep [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-royal-deep [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-royal-deep" />
                    </span>
                  </div>
                ) : null}
                <div ref={threadEndRef} />
              </div>

              {remainingOnQuestion > 0 && remainingForPlayer > 0 && !disabled && (
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending || cooldownSecondsLeft > 0}
                      onClick={() => void sendHintMessage(prompt)}
                      className="pill min-h-11 shrink-0 whitespace-nowrap px-3.5 text-[13px] text-ink transition-transform active:scale-95 disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {errorMessage && (
                <p role="alert" className="rounded-2xl bg-coral/20 px-3 py-2 text-xs font-bold text-[#ffd6df]">
                  {errorMessage}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendHintMessage(draft);
                }}
                className="flex items-center gap-2 rounded-full bg-[#eef2ff] p-1.5 pl-4 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.8)]"
              >
                <label htmlFor={`hint-input-${assignmentId}`} className="sr-only">
                  Message the AI guide
                </label>
                <input
                  id={`hint-input-${assignmentId}`}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={240}
                  disabled={disabled || isSending || remainingOnQuestion === 0 || remainingForPlayer === 0}
                  placeholder={isSolved ? "Hints are off" : remainingOnQuestion === 0 ? "No more hints for this booth" : "Message"}
                  className="min-h-11 min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-[#101b3d] placeholder:text-[#7180a8] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send"
                  className="btn3d btn-round shrink-0"
                >
                  {isSending ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : cooldownSecondsLeft > 0 ? (
                    <span className="dq-num text-sm">{cooldownSecondsLeft}s</span>
                  ) : (
                    <ArrowUp className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
