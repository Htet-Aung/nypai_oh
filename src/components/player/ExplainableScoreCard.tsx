"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  Lightbulb,
  Quote,
  ShieldCheck,
  X,
} from "lucide-react";
import { playerFetch } from "@/lib/auth/player-client";
import type { FlagSubmissionResponseDTO } from "@/types/api";
import type {
  DepthBand,
  ExplainableFeedbackDTO,
  FlagStatus,
} from "@/types/question";

export interface ExplainableScoreCardProps {
  assignmentId: string;
  submissionId: string | null;
  feedback: ExplainableFeedbackDTO;
  flagStatus: FlagStatus | null;
  playerFlagReason: string | null;
  onFlagged?: () => void;
}

function getDepthBandBadge(band?: DepthBand): { label: string; className: string } | null {
  switch (band) {
    case "in_depth":
      return {
        label: "In-Depth",
        className: "bg-emerald-100 text-emerald-900 border-emerald-300",
      };
    case "specific":
      return {
        label: "Specific",
        className: "bg-indigo-100 text-indigo-900 border-indigo-300",
      };
    case "generic":
      return {
        label: "Generic",
        className: "bg-amber-100 text-amber-900 border-amber-300",
      };
    case "off_topic":
      return {
        label: "Off-Topic",
        className: "bg-rose-100 text-rose-900 border-rose-300",
      };
    default:
      return null;
  }
}

export function ExplainableScoreCard({
  assignmentId,
  submissionId,
  feedback,
  flagStatus,
  playerFlagReason,
  onFlagged,
}: ExplainableScoreCardProps) {
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submittingFlag, setSubmittingFlag] = useState(false);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [localFlagged, setLocalFlagged] = useState(
    flagStatus === "player_flagged"
  );

  const depthBadge = getDepthBandBadge(feedback.depthBand);
  const qualityPct = Math.round(feedback.qualityScore * 100);
  const hintFactorText = `${Math.round(feedback.hintMultiplier * 100)}%`;

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submissionId || reason.trim().length < 3 || submittingFlag) return;
    setFlagError(null);
    setSubmittingFlag(true);
    try {
      const res = await playerFetch<FlagSubmissionResponseDTO>(
        `/api/questions/${assignmentId}/flag`,
        {
          method: "POST",
          body: JSON.stringify({
            submissionId,
            reason: reason.trim(),
          }),
        }
      );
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
    <section className="space-y-4 rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-passport-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8c6b32]">
            OFFICIAL ASSESSOR LEDGER
          </p>
          <h2 className="font-passport-display mt-0.5 text-sm font-bold text-[#1c1514]">
            Why I got this score
          </h2>
          <p className="mt-0.5 text-sm text-[#4a3e3a]">{feedback.summary}</p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="font-passport-mono text-xl font-extrabold text-[#6b1426] tabular-nums">
            +{feedback.pointsAwarded} / {feedback.maxPoints} pts
          </span>
          <div className="flex flex-wrap justify-end gap-1.5">
            {feedback.isPendingReview ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                <Clock className="h-3 w-3" />
                Pending Review
              </span>
            ) : null}
            {feedback.isOverridden ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d4a843] bg-[#fdf5e6] px-2.5 py-0.5 text-xs font-bold text-[#6b1426]">
                <ShieldCheck className="h-3 w-3" />
                Facilitator Overridden
              </span>
            ) : null}
            {depthBadge ? (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${depthBadge.className}`}
              >
                {depthBadge.label}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#e5dac7] bg-[#f3ece0] px-3.5 py-2.5">
        <p className="font-passport-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8c6b32]">
          SCORE FORMULA
        </p>
        <p className="font-passport-mono mt-1 text-sm font-bold text-[#1c1514] tabular-nums">
          {feedback.maxPoints} base &times; {qualityPct}% quality &times;{" "}
          {hintFactorText} hint factor ={" "}
          <span className="text-[#6b1426]">{feedback.pointsAwarded} pts</span>
        </p>
      </div>

      {feedback.criteriaScores && feedback.criteriaScores.length > 0 ? (
        <div className="space-y-2.5">
          <p className="font-passport-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8c6b32]">
            RUBRIC BREAKDOWN
          </p>
          {feedback.criteriaScores.map((c) => {
            const pct = Math.round(c.scoreRatio * 100);
            const weightPct = Math.round(c.weight * 100);
            return (
              <div
                key={c.criterionId}
                className="space-y-1.5 rounded-xl border border-[#e5dac7] bg-white p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#1c1514]">
                    {c.label}{" "}
                    <span className="font-normal text-[#6f615b] tabular-nums">
                      ({weightPct}% weight)
                    </span>
                  </span>
                  <span className="font-passport-mono text-sm font-extrabold text-[#6b1426] tabular-nums">
                    {pct}%
                  </span>
                </div>

                {c.evidenceQuote ? (
                  <div className="flex items-start gap-1.5 rounded-lg bg-[#faf6f0] px-2.5 py-1.5 text-xs italic text-[#4a3e3a]">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8c6b32]" />
                    <span>&ldquo;{c.evidenceQuote}&rdquo;</span>
                  </div>
                ) : null}

                <p className="text-xs leading-relaxed text-[#4a3e3a]">
                  {c.reason}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      {feedback.improvementTip ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-3.5 py-3 text-sm text-[#5c3d06]">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
          <div>
            <span className="font-bold">How to level up: </span>
            <span>{feedback.improvementTip}</span>
          </div>
        </div>
      ) : null}

      {feedback.explanationOnSolve ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#b7dfc5] bg-[#f4fbf6] px-3.5 py-3 text-sm text-[#14532d]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
          <span>{feedback.explanationOnSolve}</span>
        </div>
      ) : null}

      {feedback.adminOverrideNote ? (
        <div className="rounded-xl border border-[#d4a843] bg-[#fdf5e6] px-3.5 py-2.5 text-xs text-[#4a0c1b]">
          <span className="font-bold">Facilitator note: </span>
          {feedback.adminOverrideNote}
        </div>
      ) : null}

      {submissionId ? (
        <div className="pt-1">
          {localFlagged || flagStatus === "player_flagged" ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3.5 py-2.5 text-xs font-semibold text-[#8a1c30]">
              <Flag className="h-4 w-4 shrink-0 text-[#b02a37]" />
              <span>
                Flagged for facilitator review
                {playerFlagReason ? `: "${playerFlagReason}"` : "."}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFlagModalOpen(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#d8cbb8] bg-white px-3.5 py-2 text-xs font-semibold text-[#4a3e3a] hover:bg-[#f3ece0]"
            >
              <Flag className="h-4 w-4 text-[#8c6b32]" />
              <span>Disagree with grade? Flag for Facilitator</span>
            </button>
          )}
        </div>
      ) : null}

      {flagModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1514]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flag-modal-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h3
                id="flag-modal-title"
                className="font-passport-display text-base font-bold text-[#1c1514]"
              >
                Flag for Facilitator Review
              </h3>
              <button
                type="button"
                onClick={() => setFlagModalOpen(false)}
                aria-label="Close"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[#6f615b] hover:bg-[#f3ece0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-1 text-xs leading-relaxed text-[#6f615b]">
              Tell our SIT facilitator why you think this grade should be reviewed. A human facilitator will inspect your answer.
            </p>

            <form onSubmit={handleFlagSubmit} className="mt-4 space-y-3">
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={3}
                maxLength={300}
                placeholder="e.g. I mentioned the exact demo name from the booth..."
                className="w-full rounded-xl border border-[#d8cbb8] bg-white px-3 py-2.5 text-sm text-[#1c1514] placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:ring-2 focus:ring-[#6b1426]/20 focus:outline-none"
              />

              {flagError ? (
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#b02a37]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{flagError}</span>
                </div>
              ) : null}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFlagModalOpen(false)}
                  disabled={submittingFlag}
                  className="min-h-11 flex-1 rounded-xl border border-[#d8cbb8] bg-white px-3 py-2 text-sm font-semibold text-[#4a3e3a] hover:bg-[#f3ece0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingFlag || reason.trim().length < 3}
                  className="min-h-11 flex-1 rounded-xl bg-[#b02a37] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8a1c30] disabled:opacity-50"
                >
                  {submittingFlag ? "Sending..." : "Submit Flag"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
