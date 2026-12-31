"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, CheckCircle2, CircleAlert, Flag, Hourglass, Lightbulb, ShieldCheck, VenetianMask, X } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { CountUpFromZero, Notice, StarRating, starsForQuality } from "@/components/quest/QuestUi";
import { playerFetch } from "@/lib/auth/player-client";
import type { FlagSubmissionResponseDTO } from "@/types/api";
import {
  getRubricLevelLabel,
  type DepthBand,
  type ExplainableFeedbackDTO,
  type FlagStatus,
  type ModuleNoteDTO,
} from "@/types/question";

export interface ExplainableScoreCardProps {
  assignmentId: string;
  submissionId: string | null;
  questionTitle: string;
  questionText: string;
  isSolved: boolean;
  attemptsLeft: number | null;
  passPct: number;
  feedback: ExplainableFeedbackDTO;
  flagStatus: FlagStatus | null;
  playerFlagReason: string | null;
  onFlagged?: () => void;
}

function getDepthBandBadge(band?: DepthBand): { label: string; className: string } | null {
  switch (band) {
    case "in_depth":
      return { label: "In-depth", className: "bg-mint text-[#032a1b]" };
    case "specific":
      return { label: "Specific", className: "bg-sky text-[#03263a]" };
    case "generic":
      return { label: "A bit general", className: "bg-amber text-[#3a2300]" };
    case "off_topic":
      return { label: "Off-topic", className: "bg-coral text-white" };
    default:
      return null;
  }
}

const MODULE_NOTE_TITLE: Record<ModuleNoteDTO["kind"], string> = {
  mentioned: "You named a real module!",
  matched: "What you found links to a module",
  suggested: "A module you might like",
};

function EqChip({ value, label, tone = "plain" }: { value: string; label: string; tone?: "plain" | "gold" }) {
  return (
    <span
      className={`flex min-w-[64px] flex-col items-center rounded-2xl px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_6px_12px_-6px_rgba(0,0,0,0.7)] ${
        tone === "gold" ? "bg-gold text-[#3a2300]" : "bg-night-700 text-ink"
      }`}
    >
      <span className="dq-num text-lg font-bold leading-tight">{value}</span>
      <span className={`text-[10px] font-extrabold uppercase tracking-wide ${tone === "gold" ? "text-[#5c3a00]" : "text-ink-muted"}`}>
        {label}
      </span>
    </span>
  );
}

export function ExplainableScoreCard({
  assignmentId,
  submissionId,
  questionTitle,
  questionText,
  isSolved,
  attemptsLeft,
  passPct,
  feedback,
  flagStatus,
  playerFlagReason,
  onFlagged,
}: ExplainableScoreCardProps) {
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submittingFlag, setSubmittingFlag] = useState(false);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [localFlagged, setLocalFlagged] = useState(flagStatus === "player_flagged");
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (flagModalOpen && !dialog.open) dialog.showModal();
    if (!flagModalOpen && dialog.open) dialog.close();
  }, [flagModalOpen]);

  const depthBadge = getDepthBandBadge(feedback.depthBand);
  const qualityPct = Math.round(feedback.qualityScore * 100);
  const hintPct = Math.round(feedback.hintMultiplier * 100);
  const isWritten = feedback.attemptMultiplier === undefined;
  const stars = feedback.isPendingReview ? 0 : starsForQuality(feedback.qualityScore);

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submissionId || reason.trim().length < 3 || submittingFlag) return;
    setFlagError(null);
    setSubmittingFlag(true);
    try {
      const res = await playerFetch<FlagSubmissionResponseDTO>(`/api/questions/${assignmentId}/flag`, {
        method: "POST",
        body: JSON.stringify({ submissionId, reason: reason.trim() }),
      });
      if (!res.ok) {
        setFlagError(res.error.message);
        return;
      }
      setLocalFlagged(true);
      setFlagModalOpen(false);
      setReason("");
      onFlagged?.();
    } finally {
      setSubmittingFlag(false);
    }
  };

  return (
    <section className="clay dq-drop overflow-hidden p-5" aria-label="Why I got this score">
      {feedback.injection ? (
        <Notice tone="info" icon={VenetianMask} title="Nice try, prompt injector!" className="mb-4">
          <p>
            You tried to trick our AI instead of just answering. If you like doing things the unconventional way,
            Cybersecurity &amp; Digital Forensics (C54) could suit you. Ask the C54 booth about their{" "}
            <strong>Applied AI for Cybersecurity Project</strong> module!
          </p>
          <p className="mt-1.5 font-bold">
            {feedback.injection === "mixed"
              ? "We only marked the real part of your answer."
              : feedback.isFreeRetry
                ? "This one didn't use up a try. Have another go with a real answer."
                : "This one used up a try. Send a real answer next time."}
          </p>
        </Notice>
      ) : null}

      {!isSolved && !feedback.isPendingReview && !feedback.isOverridden ? (
        <Notice tone="danger" icon={CircleAlert} title="Not cleared yet" className="mb-4">
          {isWritten
            ? `Your answer got ${qualityPct}%. You need ${passPct}% to clear this booth. ${
                attemptsLeft === 0
                  ? "You've used all your tries, but you keep your best points."
                  : "Add what's missing below and send it again."
              }`
            : "That's not right yet. Check the booth and try again."}
        </Notice>
      ) : null}

      <div className="flex flex-col items-center text-center">
        {feedback.isPendingReview ? (
          <div className="dq-float">
            <ClayIcon name="lock" size={72} />
          </div>
        ) : (
          <StarRating stars={stars} size={46} />
        )}

        <p className="mt-3 font-display text-[44px] font-bold leading-none text-gold drop-shadow-[0_3px_0_rgba(120,60,0,0.6)]">
          +<CountUpFromZero value={feedback.pointsAwarded} className="dq-num dq-count-glow" />
          <span className="text-xl text-gold-soft"> / {feedback.maxPoints}</span>
        </p>

        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {feedback.isPendingReview ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-1 text-xs font-extrabold text-[#3a2300]">
              <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
              Waiting for a staff check
            </span>
          ) : null}
          {feedback.isOverridden ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-royal px-2.5 py-1 text-xs font-extrabold text-white">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Updated by staff
            </span>
          ) : null}
          {depthBadge ? (
            <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${depthBadge.className}`}>
              {depthBadge.label}
            </span>
          ) : null}
        </div>

        <p className="mt-3 text-sm font-semibold leading-relaxed text-ink-soft">{feedback.summary}</p>
      </div>

      <div className="clay-inset mt-4 p-3">
        <p className="px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">How we worked it out</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <EqChip value={String(feedback.maxPoints)} label="Max" />
          <span className="font-display text-lg font-bold text-ink-muted" aria-hidden="true">×</span>
          <EqChip value={`${qualityPct}%`} label="Quality" />
          <span className="font-display text-lg font-bold text-ink-muted" aria-hidden="true">×</span>
          <EqChip value={`${hintPct}%`} label="Hint" />
          {feedback.attemptMultiplier !== undefined ? (
            <>
              <span className="font-display text-lg font-bold text-ink-muted" aria-hidden="true">×</span>
              <EqChip value={`${Math.round(feedback.attemptMultiplier * 100)}%`} label="Tries" />
            </>
          ) : null}
          <span className="font-display text-lg font-bold text-ink-muted" aria-hidden="true">=</span>
          <EqChip value={String(feedback.pointsAwarded)} label="Points" tone="gold" />
        </div>
      </div>

      {feedback.criteriaScores && feedback.criteriaScores.length > 0 ? (
        <div className="mt-4 space-y-3">
          <p className="px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">What the AI checked</p>
          {feedback.criteriaScores.map((c, i) => {
            const pct = Math.round(c.scoreRatio * 100);
            const weightPct = Math.round(c.weight * 100);
            const trackTone = pct >= 75 ? "track-mint" : pct >= 45 ? "track-gold" : "";
            return (
              <div key={c.criterionId} className="clay-inset dq-rise space-y-2 p-3.5" style={{ "--i": i } as React.CSSProperties}>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-bold leading-snug text-ink">
                    {c.label}
                    <span className="ml-1 text-xs font-bold text-ink-muted">({weightPct}% of score)</span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-bold text-gold">
                    {getRubricLevelLabel(c.scoreRatio)}
                    <span className="dq-num block text-xs text-ink-muted">{pct}%</span>
                  </span>
                </div>
                <div className={`track ${trackTone}`}>
                  <i style={{ width: `calc(${Math.max(pct, 4)}% - 4px)` }} />
                </div>
                {c.evidenceQuote ? (
                  <p className="bubble-me px-3 py-2 text-xs font-semibold italic">&ldquo;{c.evidenceQuote}&rdquo;</p>
                ) : null}
                <p className="text-xs font-semibold leading-relaxed text-ink-soft">{c.reason}</p>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        {feedback.moduleNote ? (
          <Notice tone="info" icon={BookOpen} title={MODULE_NOTE_TITLE[feedback.moduleNote.kind]}>
            <p>
              <strong>{feedback.moduleNote.moduleName}</strong> (Year {feedback.moduleNote.year},{" "}
              {feedback.moduleNote.courseCode})
            </p>
            {feedback.moduleNote.connection ? <p className="mt-1">{feedback.moduleNote.connection}</p> : null}
          </Notice>
        ) : null}

        {feedback.isOffSyllabus ? (
          <Notice tone="warn" title="Not quite this course">
            We couldn&apos;t link your answer to this booth or its modules, so the score is limited. Tell us about
            something you saw here.
          </Notice>
        ) : null}

        {feedback.improvementTip ? (
          <Notice tone="warn" icon={Lightbulb} title="Level-up tip">
            {feedback.improvementTip}
          </Notice>
        ) : null}

        {feedback.explanationOnSolve ? (
          <Notice tone="success" icon={CheckCircle2}>
            {feedback.explanationOnSolve}
          </Notice>
        ) : null}

        {feedback.adminOverrideNote ? (
          <Notice tone="info" icon={ShieldCheck} title="Note from staff">
            {feedback.adminOverrideNote}
          </Notice>
        ) : null}
      </div>

      {submissionId ? (
        <div className="mt-4">
          {localFlagged || flagStatus === "player_flagged" ? (
            <Notice tone="danger" icon={Flag} title="Sent to staff for a second look">
              <p className="font-bold">{questionTitle}</p>
              {playerFlagReason ? <p>&ldquo;{playerFlagReason}&rdquo;</p> : null}
            </Notice>
          ) : (
            <button
              type="button"
              onClick={() => setFlagModalOpen(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold text-ink-muted transition-colors hover:text-ink"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
              Think this score is unfair? Ask staff to check
            </button>
          )}
        </div>
      ) : null}

      {flagModalOpen ? (
        <dialog
          ref={dialogRef}
          aria-labelledby="flag-modal-title"
          onCancel={(event) => {
            event.preventDefault();
            if (!submittingFlag) setFlagModalOpen(false);
          }}
          onClick={(event) => {
            if (event.target === dialogRef.current && !submittingFlag) setFlagModalOpen(false);
          }}
          className="dq-sheet m-0 mt-auto max-h-none w-full max-w-none overflow-visible bg-transparent p-0 text-ink backdrop:bg-night-950/70 backdrop:backdrop-blur-sm"
        >
          <div className="mx-auto w-full max-w-md px-2.5 pb-[max(env(safe-area-inset-bottom),12px)] pt-12">
            <div className="clay relative px-5 pb-5 pt-12">
              <div className="dq-float absolute -top-11 left-1/2 -translate-x-1/2">
                <ClayIcon name="shield" size={84} />
              </div>
              <button
                type="button"
                onClick={() => setFlagModalOpen(false)}
                aria-label="Close"
                className="btn3d btn3d-ghost btn-round absolute right-3 top-3"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>

              <h3 id="flag-modal-title" className="text-center text-2xl font-semibold text-ink">
                Ask staff to check
              </h3>
              <p className="mt-1 text-center text-sm text-ink-soft">
                Tell us why. A real person will look at your answer.
              </p>

              <form onSubmit={handleFlagSubmit} className="mt-4 space-y-3">
                <div className="clay-inset max-h-40 overflow-y-auto p-3 text-sm">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">
                    The question
                  </p>
                  <p className="mt-1 font-bold text-ink">{questionTitle}</p>
                  <p className="mt-0.5 whitespace-pre-line text-ink-soft">{questionText}</p>
                </div>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  minLength={3}
                  maxLength={300}
                  placeholder="e.g. I named the exact demo from the booth…"
                  className="clay-field resize-none"
                />

                {flagError ? (
                  <Notice tone="danger" role="alert">
                    {flagError}
                  </Notice>
                ) : null}

                <button
                  type="submit"
                  disabled={submittingFlag || reason.trim().length < 3}
                  className="btn3d btn3d-coral w-full"
                >
                  {submittingFlag ? "Sending…" : "Send to staff"}
                </button>
                <button
                  type="button"
                  onClick={() => setFlagModalOpen(false)}
                  disabled={submittingFlag}
                  className="btn3d btn3d-ghost w-full"
                >
                  Cancel
                </button>
              </form>
            </div>
          </div>
        </dialog>
      ) : null}
    </section>
  );
}
