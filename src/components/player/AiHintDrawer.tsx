"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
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
  disabled = false,
  onHintUnlocked,
}: AiHintDrawerProps) {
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

  return (
    <section
      aria-label="Travel Desk Hint Concierge"
      className="overflow-hidden rounded-2xl border border-[#d4a843]/70 bg-[#fdfbf7] shadow-xs"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f3ece0]/70"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#6b1426] text-[#f2cf78]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#1c1514]">
              Travel Desk Hint Concierge
            </p>
            <p className="text-xs text-[#6f615b]">
              {unlocked
                ? `Unlocked on this page (${remainingOnQuestion} left here)`
                : "Anti-spoiler booth nudge • 0.85× multiplier on this question"}
            </p>
          </div>
        </div>
        <span className="text-[#6f615b]">
          {isOpen ? (
            <ChevronUp className="h-5 w-5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-[#e5dac7] px-4 py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6f615b]">
            <span className="font-passport-mono font-bold text-[#6b1426]">
              {courseCode} &bull; {boothTitle}
            </span>
            <span className="font-passport-mono tabular-nums">
              {remainingOnQuestion}/5 left here &bull; {remainingForPlayer}/20 total
            </span>
          </div>

          {isLoadingThread ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#6f615b]">
              <Loader2 className="h-4 w-4 animate-spin text-[#6b1426]" aria-hidden="true" />
              Loading hint history...
            </div>
          ) : !confirmedUnlock ? (
            <div className="rounded-xl border border-[#d4a843] bg-[#fdf5e6] p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]"
                  aria-hidden="true"
                />
                <div className="space-y-2 text-sm text-[#5c3d06]">
                  <p className="font-bold">
                    Unlock AI Hint Guide for this question?
                  </p>
                  <p className="text-xs leading-relaxed text-[#6b4407]">
                    Using AI hints on this question applies a{" "}
                    <strong>0.85× score multiplier</strong> to this question only.
                    Follow-up nudges on this same question incur{" "}
                    <strong>no extra penalty</strong>, and the guide will never spoil
                    the exact answer.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setConfirmedUnlock(true)}
                      className="min-h-11 rounded-xl bg-[#b45309] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#92400e] disabled:opacity-50"
                    >
                      Unlock Hints (0.85×)
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="min-h-11 rounded-xl border border-[#d4a843] bg-white px-4 py-2 text-sm font-medium text-[#5c3d06] transition hover:bg-[#f3ece0]"
                    >
                      Keep Trying Without Hint
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.length > 0 ? (
                <div className="max-h-64 space-y-2.5 overflow-y-auto rounded-xl border border-[#e5dac7] bg-[#faf6f0] p-3">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "bg-[#6b1426] text-[#faf6f0]"
                            : "border border-[#e5dac7] bg-white text-[#1c1514]"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  <div ref={threadEndRef} />
                </div>
              ) : (
                <p className="rounded-xl bg-[#f3ece0] px-3 py-2.5 text-xs text-[#4a3e3a]">
                  Ask what to look for or what to ask the student helpers at this
                  booth.
                </p>
              )}

              {remainingOnQuestion > 0 && remainingForPlayer > 0 && !disabled && (
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending || cooldownSecondsLeft > 0}
                      onClick={() => void sendHintMessage(prompt)}
                      className="min-h-11 rounded-xl border border-[#d8cbb8] bg-[#f3ece0] px-3 py-2 text-left text-xs font-medium text-[#4a0c1b] transition hover:bg-[#eadcc8] disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3 py-2 text-xs font-medium text-[#8a1c30]"
                >
                  {errorMessage}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendHintMessage(draft);
                }}
                className="flex items-stretch gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={240}
                  disabled={
                    disabled ||
                    isSending ||
                    remainingOnQuestion === 0 ||
                    remainingForPlayer === 0
                  }
                  placeholder={
                    remainingOnQuestion === 0
                      ? "Question hint limit reached"
                      : "Ask for a booth nudge..."
                  }
                  className="min-h-11 flex-1 rounded-xl border border-[#d8cbb8] bg-white px-3.5 text-sm text-[#1c1514] placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:outline-none disabled:bg-[#f3ece0]"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  className="passport-btn-primary flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : cooldownSecondsLeft > 0 ? (
                    <span className="font-passport-mono tabular-nums">{cooldownSecondsLeft}s</span>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Send</span>
                    </>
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
