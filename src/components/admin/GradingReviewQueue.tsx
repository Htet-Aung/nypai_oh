"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sliders,
} from "lucide-react";
import type {
  AdminGradingQueueItemDTO,
  AdminSessionSummaryDTO,
} from "@/types/api";
import { getRubricLevelLabel, type GradingAuditDTO, type ScoringConfig } from "@/types/question";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { adminFetch, formatDateTime } from "@/components/admin/admin-fetch";

interface GradingResponse {
  serverNow: number;
  items: AdminGradingQueueItemDTO[];
}

export function GradingReviewQueue() {
  const [sessions, setSessions] = useState<AdminSessionSummaryDTO[]>([]);
  const [sessionId, setSessionId] = useState<string>("all");
  const [filter, setFilter] = useState<"needs_review" | "all">("needs_review");
  const [items, setItems] = useState<AdminGradingQueueItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [overrideTarget, setOverrideTarget] =
    useState<AdminGradingQueueItemDTO | null>(null);
  const [overridePoints, setOverridePoints] = useState(0);
  const [overrideMarkSolved, setOverrideMarkSolved] = useState(true);
  const [overrideNote, setOverrideNote] = useState("");
  const [submittingOverride, setSubmittingOverride] = useState(false);

  const loadSessions = useCallback(async () => {
    const res = await adminFetch<{ sessions: AdminSessionSummaryDTO[] }>(
      "/api/admin/sessions"
    );
    if (res.ok) {
      setSessions(res.data.sessions);
    }
  }, []);

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ filter });
    if (sessionId !== "all") params.set("sessionId", sessionId);

    const res = await adminFetch<GradingResponse>(
      `/api/admin/grading?${params.toString()}`
    );
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setErrorMsg(null);
    setItems(res.data.items);
  }, [filter, sessionId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    void fetchQueue();
  }, [fetchQueue]);

  function openOverrideModal(item: AdminGradingQueueItemDTO) {
    setOverrideTarget(item);
    setOverridePoints(item.adminOverridePoints ?? item.pointsAwarded);
    setOverrideMarkSolved(true);
    setOverrideNote(item.adminOverrideNote ?? "");
  }

  async function handleSubmitOverride(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!overrideTarget || submittingOverride) return;

    setSubmittingOverride(true);
    setErrorMsg(null);

    const res = await adminFetch<AdminGradingQueueItemDTO>(
      `/api/admin/grading/${overrideTarget.submissionId}/override`,
      {
        method: "POST",
        body: JSON.stringify({
          overridePoints,
          note: overrideNote.trim(),
          markSolved: overrideMarkSolved,
        }),
      }
    );

    setSubmittingOverride(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setOverrideTarget(null);
    setNoticeMsg(
      `Overrode submission for #${res.data.playerCode} (${res.data.courseCode}) to ${res.data.pointsAwarded} pts.`
    );
    await fetchQueue();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Responsible AI Grading &amp; Recourse Queue
          </h2>
          <p className="text-sm text-slate-600">
            Inspect player-flagged responses, low-confidence AI evaluations, and timed-out submissions. Overrides are logged in <code className="font-mono">audit_logs</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchQueue()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh Queue
        </button>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900"
        >
          {errorMsg}
        </div>
      ) : null}

      {noticeMsg ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"
        >
          {noticeMsg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setFilter("needs_review")}
            className={`min-h-9 rounded-lg px-3.5 text-sm font-bold ${
              filter === "needs_review"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Flagged &amp; Pending Review
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`min-h-9 rounded-lg px-3.5 text-sm font-bold ${
              filter === "all"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All Submissions
          </button>
        </div>

        <select
          aria-label="Filter submissions by session"
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
        >
          <option value="all">All Sessions</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.joinCode})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading grading queue...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
          <p className="mt-2 text-base font-bold text-slate-800">Queue Clear</p>
          <p className="mt-1 text-sm text-slate-500">
            No flagged or pending-review submissions match this filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const audit = item.gradingAudit as GradingAuditDTO;

            return (
              <article
                key={item.submissionId}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        #{item.playerCode}
                      </span>
                      <span className="font-bold text-slate-900">{item.playerNickname}</span>
                      <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-xs font-bold text-blue-900">
                        {item.courseCode}
                      </span>
                      <span className="text-sm font-semibold text-slate-700">
                        {item.promptTitle}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {item.sessionName} • Attempt #{item.attemptNumber} •{" "}
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.flagStatus === "player_flagged" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Player Flagged
                      </span>
                    ) : item.flagStatus === "ai_low_confidence" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-950">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        AI Low Confidence / Timeout
                      </span>
                    ) : item.flagStatus === "resolved" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-950">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Resolved
                      </span>
                    ) : null}

                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-800">
                      {item.pointsAwarded} / {item.maxPoints} pts ({item.gradingStatus})
                    </span>

                    <button
                      type="button"
                      onClick={() => openOverrideModal(item)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Override Score
                    </button>
                  </div>
                </div>

                {item.playerFlagReason ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                    <strong>Student Flag Note:</strong> &ldquo;{item.playerFlagReason}&rdquo;
                  </div>
                ) : null}

                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-blue-900">
                    Question Asked
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-900">
                    {item.questionText}
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Student Response
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-900">
                      {item.answerText}
                    </p>
                  </div>

                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wide text-slate-500">
                        AI Grading Explanation &amp; Audit
                      </span>
                      <span className="font-mono text-slate-600">
                        {audit?.model ?? "deterministic"} • q={item.qualityScore.toFixed(2)} •
                        hint={item.hintMultiplierApplied}x
                        {item.explainableFeedback.attemptMultiplier !== undefined
                          ? ` • tries=${item.explainableFeedback.attemptMultiplier}x`
                          : ""}
                        {audit?.latencyMs ? ` • ${audit.latencyMs}ms` : ""}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-slate-800">
                      {item.explainableFeedback.summary || "No summary recorded."}
                    </p>

                    {item.explainableFeedback.criteriaScores?.length ? (
                      <div className="space-y-1.5 pt-1">
                        {item.explainableFeedback.criteriaScores.map((c) => (
                          <div
                            key={c.criterionId}
                            className="rounded-lg border border-slate-200 bg-white p-2"
                          >
                            <div className="flex justify-between font-semibold text-slate-900">
                              <span>{c.label}</span>
                              <span>
                                {getRubricLevelLabel(c.scoreRatio)} · {Math.round(c.scoreRatio * 100)}%
                                (w={c.weight})
                              </span>
                            </div>
                            {c.evidenceQuote ? (
                              <p className="mt-0.5 italic text-slate-600">
                                Quote: &ldquo;{c.evidenceQuote}&rdquo;
                              </p>
                            ) : null}
                            <p className="mt-0.5 text-slate-600">{c.reason}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {audit?.injectionSuspected ? (
                      <p className="font-bold text-rose-700">
                        Prompt injection attempt suspected by grader.
                      </p>
                    ) : null}

                    {item.adminOverrideNote ? (
                      <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 font-semibold text-emerald-900">
                        Admin Override ({item.adminOverridePoints} pts): {item.adminOverrideNote}
                      </p>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AdminDialog
        open={Boolean(overrideTarget)}
        onClose={() => setOverrideTarget(null)}
        title="Override Submission Grade"
        description={
          overrideTarget
            ? `#${overrideTarget.playerCode} (${overrideTarget.playerNickname}) — ${overrideTarget.courseCode}: ${overrideTarget.promptTitle}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {overrideTarget ? (
          <form onSubmit={handleSubmitOverride} className="space-y-4">
            <div>
              <label
                htmlFor="override-points"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Override Points (0 – {overrideTarget.maxPoints}) *
              </label>
              <input
                id="override-points"
                type="number"
                required
                min={0}
                max={overrideTarget.maxPoints}
                value={overridePoints}
                onChange={(e) =>
                  setOverridePoints(
                    Math.max(
                      0,
                      Math.min(overrideTarget.maxPoints, Number(e.target.value) || 0)
                    )
                  )
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-base font-bold"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={overrideMarkSolved}
                onChange={(e) => setOverrideMarkSolved(e.target.checked)}
                className="h-4 w-4 accent-slate-900"
              />
              Mark booth question as Solved
            </label>

            <div>
              <label
                htmlFor="override-note"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Audit Note (Shown to student &amp; logged) *
              </label>
              <textarea
                id="override-note"
                required
                minLength={3}
                maxLength={500}
                rows={3}
                value={overrideNote}
                onChange={(e) => setOverrideNote(e.target.value)}
                placeholder="e.g. Verified student spoke to C43 presenter about vision demo."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingOverride}
                className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {submittingOverride ? "Saving..." : "Apply Override"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminDialog>
    </div>
  );
}

export function ScoringConfigEditor() {
  const [sessions, setSessions] = useState<AdminSessionSummaryDTO[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [config, setConfig] = useState<ScoringConfig | null>(null);
  const [hintStepsInput, setHintStepsInput] = useState("1.0, 0.85");
  const [tryStepsInput, setTryStepsInput] = useState("1, 0.75, 0.5, 0.25");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    const res = await adminFetch<{ sessions: AdminSessionSummaryDTO[] }>(
      "/api/admin/sessions"
    );
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSessions(res.data.sessions);
    const first =
      res.data.sessions.find((s) => s.status === "active") ?? res.data.sessions[0];
    if (first) {
      setSelectedSessionId(first.id);
      setConfig(first.scoringConfig);
      setHintStepsInput(first.scoringConfig.hintMultiplierByCount.join(", "));
      setTryStepsInput(first.scoringConfig.attemptMultiplierByTry.join(", "));
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  function handleSelectSession(sid: string) {
    setSelectedSessionId(sid);
    const found = sessions.find((s) => s.id === sid);
    if (found) {
      setConfig(found.scoringConfig);
      setHintStepsInput(found.scoringConfig.hintMultiplierByCount.join(", "));
      setTryStepsInput(found.scoringConfig.attemptMultiplierByTry.join(", "));
      setNoticeMsg(null);
      setErrorMsg(null);
    }
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedSessionId || !config || saving) return;

    const parseSteps = (input: string) =>
      input
        .split(",")
        .filter((s) => s.trim())
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 1);
    const parsedSteps = parseSteps(hintStepsInput);
    const parsedTrySteps = parseSteps(tryStepsInput);

    if (parsedSteps.length === 0) {
      setErrorMsg("Enter at least one valid hint multiplier between 0 and 1 (e.g. 1.0, 0.85)");
      return;
    }

    if (parsedTrySteps.length === 0) {
      setErrorMsg("Enter at least one valid try multiplier between 0 and 1 (e.g. 1, 0.75, 0.5, 0.25)");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const payload: ScoringConfig = {
      ...config,
      hintMultiplierByCount: parsedSteps,
      attemptMultiplierByTry: parsedTrySteps,
    };

    const res = await adminFetch<{ serverNow: number }>(
      `/api/admin/sessions/${selectedSessionId}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          action: "update_settings",
          scoringConfig: payload,
        }),
      }
    );

    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setNoticeMsg("Session scoringConfigJson weights saved.");
    await loadSessions();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading session scoring configs...
      </div>
    );
  }

  if (!config) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Create a session first to configure its scoring weights.
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Sliders className="h-5 w-5 text-blue-600" aria-hidden="true" />
            Deterministic Scoring Weights (<code className="font-mono text-sm">scoringConfigJson</code>)
          </h2>
          <p className="text-xs text-slate-600">
            All point math runs deterministically in TypeScript using these per-session weights.
          </p>
        </div>

        <select
          aria-label="Select session for scoring config"
          value={selectedSessionId}
          onChange={(e) => handleSelectSession(e.target.value)}
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
        >
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.joinCode})
            </option>
          ))}
        </select>
      </div>

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
          {errorMsg}
        </div>
      ) : null}

      {noticeMsg ? (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {noticeMsg}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Hint Multipliers (0 hints, 1+ hints)
          </label>
          <input
            required
            value={hintStepsInput}
            onChange={(e) => setHintStepsInput(e.target.value)}
            placeholder="1.0, 0.85"
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="try-multipliers"
            className="mb-1 block text-xs font-bold uppercase text-slate-600"
          >
            Points Kept Per Try (not written answers)
          </label>
          <input
            id="try-multipliers"
            required
            value={tryStepsInput}
            onChange={(e) => setTryStepsInput(e.target.value)}
            placeholder="1, 0.75, 0.5, 0.25"
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Hint Multiplier Floor (0..1)
          </label>
          <input
            type="number"
            step="0.05"
            min={0}
            max={1}
            required
            value={config.hintMultiplierFloor}
            onChange={(e) =>
              setConfig({ ...config, hintMultiplierFloor: Number(e.target.value) || 0 })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Pass Quality Threshold (0..1)
          </label>
          <input
            type="number"
            step="0.05"
            min={0}
            max={1}
            required
            value={config.passQualityThreshold}
            onChange={(e) =>
              setConfig({ ...config, passQualityThreshold: Number(e.target.value) || 0 })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Completion Bonus Points
          </label>
          <input
            type="number"
            min={0}
            max={5000}
            required
            value={config.completionBonusPoints}
            onChange={(e) =>
              setConfig({ ...config, completionBonusPoints: Number(e.target.value) || 0 })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Completion Min Solved Ratio (0..1)
          </label>
          <input
            type="number"
            step="0.05"
            min={0}
            max={1}
            required
            value={config.completionMinSolvedRatio}
            onChange={(e) =>
              setConfig({
                ...config,
                completionMinSolvedRatio: Number(e.target.value) || 0,
              })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Max Time Bonus Points
          </label>
          <input
            type="number"
            min={0}
            max={5000}
            required
            value={config.maxTimeBonusPoints}
            onChange={(e) =>
              setConfig({ ...config, maxTimeBonusPoints: Number(e.target.value) || 0 })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
            Rescue Estimate (Pts / Solved Booth)
          </label>
          <input
            type="number"
            min={0}
            max={1000}
            required
            value={config.pointsPerRescueSolvedDefault}
            onChange={(e) =>
              setConfig({
                ...config,
                pointsPerRescueSolvedDefault: Number(e.target.value) || 0,
              })
            }
            className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Scoring Config"}
        </button>
      </div>
    </form>
  );
}
