"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  Clock,
  Copy,
  DatabaseBackup,
  ExternalLink,
  Flag,
  HelpCircle,
  Loader2,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type { AdminSessionSummaryDTO } from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { SessionStatusBadge } from "@/components/admin/Badge";
import {
  adminFetch,
  formatCountdown,
  formatDateTime,
} from "@/components/admin/admin-fetch";

interface SessionTelemetry {
  totalJoined: number;
  activeSolvers: number;
  completedAllCount: number;
  aiHintsTriggered: number;
  redeemedCount: number;
  tierBreakdown: Record<string, number>;
}

interface SessionsPayload {
  serverNow: number;
  sessions: AdminSessionSummaryDTO[];
  telemetry: Record<string, SessionTelemetry>;
}

export function SessionsDashboard() {
  const [data, setData] = useState<SessionsPayload | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDuration, setNewDuration] = useState(45);
  const [newJoinCode, setNewJoinCode] = useState("");

  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] =
    useState<AdminSessionSummaryDTO | null>(null);

  const clockOffsetRef = useRef(0);
  const [remainingMs, setRemainingMs] = useState(0);

  const fetchSessions = useCallback(async () => {
    const res = await adminFetch<SessionsPayload>("/api/admin/sessions");
    if (!res.ok) {
      setErrorMsg(res.message);
      setLoading(false);
      return;
    }

    clockOffsetRef.current = res.data.serverNow - Date.now();
    setData(res.data);
    setErrorMsg(null);
    setLoading(false);

    setSelectedId((prev) => {
      if (prev && res.data.sessions.some((s) => s.id === prev)) return prev;
      const preferred =
        res.data.sessions.find((s) => s.status === "active") ??
        res.data.sessions.find((s) => s.status === "lobby") ??
        res.data.sessions[0];
      return preferred?.id ?? "";
    });
  }, []);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSessions();
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchSessions]);

  const selectedSession = useMemo(() => {
    if (!data) return null;
    return data.sessions.find((s) => s.id === selectedId) ?? data.sessions[0] ?? null;
  }, [data, selectedId]);

  const selectedTelemetry = selectedSession
    ? data?.telemetry[selectedSession.id] ?? null
    : null;

  useEffect(() => {
    const tick = setInterval(() => {
      const endsAt = selectedSession?.endsAt;
      if (!endsAt || selectedSession?.status !== "active") {
        setRemainingMs(0);
        return;
      }
      setRemainingMs(Math.max(0, endsAt - (Date.now() + clockOffsetRef.current)));
    }, 250);
    return () => clearInterval(tick);
  }, [selectedSession?.endsAt, selectedSession?.status]);

  async function runSessionAction(
    sessionId: string,
    action: "open_lobby" | "start" | "extend" | "end",
    deltaMinutes?: number
  ) {
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await adminFetch<{ serverNow: number }>(`/api/admin/sessions/${sessionId}`, {
      method: "PATCH",
      body: JSON.stringify({ action, deltaMinutes }),
    });

    setMutating(false);
    setConfirmEndOpen(false);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    await fetchSessions();
  }

  async function handleCreateSession(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mutating) return;

    setMutating(true);
    setErrorMsg(null);

    const res = await adminFetch<AdminSessionSummaryDTO>("/api/admin/sessions", {
      method: "POST",
      body: JSON.stringify({
        name: newName,
        durationMinutes: newDuration,
        joinCode: newJoinCode.trim() || undefined,
      }),
    });

    setMutating(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setCreateOpen(false);
    setNewName("");
    setNewDuration(45);
    setNewJoinCode("");
    setSelectedId(res.data.id);
    setNoticeMsg(`Created session "${res.data.name}" (${res.data.joinCode}).`);
    await fetchSessions();
  }

  async function handleDeleteDraft() {
    if (!confirmDeleteSession || mutating) return;
    setMutating(true);
    setErrorMsg(null);

    const res = await adminFetch<{ deletedId: string }>(
      `/api/admin/sessions/${confirmDeleteSession.id}`,
      { method: "DELETE" }
    );

    setMutating(false);
    setConfirmDeleteSession(null);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setNoticeMsg(`Deleted draft session "${confirmDeleteSession.name}".`);
    await fetchSessions();
  }

  async function copyJoinCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      // Ignore clipboard failure in insecure contexts
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Session Control</h1>
          <p className="text-sm text-slate-600">
            Open lobbies, start the server-synced 45-minute timer, adjust time live, and monitor campus telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
              autoRefresh
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {autoRefresh ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            {autoRefresh ? "Auto-Sync On (3s)" : "Auto-Sync Paused"}
          </button>

          <button
            type="button"
            onClick={() => void fetchSessions()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>

          <a
            href="/api/admin/backup"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <DatabaseBackup className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Download DB Snapshot
          </a>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Session
          </button>
        </div>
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

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading sessions...
        </div>
      ) : !selectedSession ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No sessions created yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Click &ldquo;Create Session&rdquo; to set up Session 1 or Session 2.
          </p>
        </div>
      ) : (
        <>
          {/* Selected Session Control Deck */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SessionStatusBadge status={selectedSession.status} />
                  <h2 className="text-xl font-bold text-slate-900">
                    {selectedSession.name}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                  <button
                    type="button"
                    onClick={() => void copyJoinCode(selectedSession.joinCode)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-sm font-bold text-slate-900 hover:bg-slate-100"
                  >
                    Code: {selectedSession.joinCode}
                    {copiedCode === selectedSession.joinCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    )}
                  </button>
                  <span>Duration: {selectedSession.durationMinutes} mins</span>
                  <span>• Started: {formatDateTime(selectedSession.startedAt)}</span>
                  <span>• Ends: {formatDateTime(selectedSession.endsAt)}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-950 px-6 py-3 text-center text-white">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Server Timer
                </p>
                <p
                  className={`font-mono text-4xl font-black tracking-tight ${
                    selectedSession.status === "active" && remainingMs <= 3 * 60_000
                      ? "text-rose-400"
                      : selectedSession.status === "active" && remainingMs <= 10 * 60_000
                        ? "text-amber-300"
                        : "text-white"
                  }`}
                >
                  {selectedSession.status === "active"
                    ? formatCountdown(remainingMs)
                    : selectedSession.status === "ended"
                      ? "00:00"
                      : `${String(selectedSession.durationMinutes).padStart(2, "0")}:00`}
                </p>
              </div>
            </div>

            {/* Lifecycle Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(selectedSession.status === "draft" ||
                  selectedSession.status === "lobby") && (
                  <>
                    {selectedSession.status === "draft" ? (
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void runSessionAction(selectedSession.id, "open_lobby")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                      >
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        Open Lobby
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "start")}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start Timer ({selectedSession.durationMinutes}m)
                    </button>
                  </>
                )}

                {selectedSession.status === "active" ? (
                  <>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "extend", 5)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                    >
                      +5 mins
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "extend", 1)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                    >
                      +1 min
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "extend", -1)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                    >
                      -1 min
                    </button>
                  </>
                ) : null}

                {(selectedSession.status === "lobby" ||
                  selectedSession.status === "active") && (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => setConfirmEndOpen(true)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    <Flag className="h-4 w-4" aria-hidden="true" />
                    End Session Now
                  </button>
                )}

                {selectedSession.status === "ended" ? (
                  <>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "extend", 5)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Re-open (+5 mins)
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void runSessionAction(selectedSession.id, "extend", 10)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Re-open (+10 mins)
                    </button>
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/projector?sessionId=${encodeURIComponent(selectedSession.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 text-sm font-bold text-indigo-900 hover:bg-indigo-100"
                >
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                  Open Projector
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>

                <Link
                  href="/admin/verify"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Booth Verify
                </Link>
              </div>
            </div>

            {/* Live Telemetry Cards */}
            {selectedTelemetry ? (
              <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Total Joined
                    </p>
                    <p className="mt-1.5 text-2xl font-black text-slate-900">
                      {selectedTelemetry.totalJoined}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Active Solvers (1+ clue)
                    </p>
                    <p className="mt-1.5 text-2xl font-black text-slate-900">
                      {selectedTelemetry.activeSolvers}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Completed All Clues
                    </p>
                    <p className="mt-1.5 text-2xl font-black text-emerald-700">
                      {selectedTelemetry.completedAllCount}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      AI Hint Clues Triggered
                    </p>
                    <p className="mt-1.5 text-2xl font-black text-amber-700">
                      {selectedTelemetry.aiHintsTriggered}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      Prizes Redeemed
                    </p>
                    <p className="mt-1.5 text-2xl font-black text-indigo-700">
                      {selectedTelemetry.redeemedCount}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Tier Breakdown:
                  </span>
                  {Object.entries(selectedTelemetry.tierBreakdown).map(([tier, count]) => (
                    <span
                      key={tier}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800"
                    >
                      {tier}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* All Sessions Selector List */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="mb-4 text-lg font-bold text-slate-900">All Sessions</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {data?.sessions.map((s) => {
                const isSelected = s.id === selectedSession.id;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-4 transition ${
                      isSelected
                        ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <SessionStatusBadge status={s.status} />
                        <span className="font-mono text-xs font-bold text-slate-700">
                          {s.joinCode}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate font-bold text-slate-900">{s.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {s.playerCount} players • {s.solvedSubmissionCount} solves •{" "}
                        {s.redeemedCount} claimed
                      </p>
                    </button>

                    {s.status === "draft" && s.playerCount === 0 ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSession(s)}
                        aria-label={`Delete draft session ${s.name}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Create Session Modal */}
      <AdminDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Session"
        description="Set up a new Open House slot or dry-run session. Sessions start as Draft until you open the lobby."
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <div>
            <label
              htmlFor="new-session-name"
              className="mb-1 block text-sm font-semibold text-slate-800"
            >
              Session Name
            </label>
            <input
              id="new-session-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Open House 2027 — Session 1 (12:30pm)"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-session-duration"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Duration (minutes)
              </label>
              <input
                id="new-session-duration"
                type="number"
                min={5}
                max={180}
                required
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value) || 45)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="new-session-code"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Custom Join Code (Optional)
              </label>
              <input
                id="new-session-code"
                type="text"
                maxLength={10}
                value={newJoinCode}
                onChange={(e) => setNewJoinCode(e.target.value.toUpperCase())}
                placeholder="Auto-generated if blank"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-base uppercase text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutating}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {mutating ? "Creating..." : "Create Session"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* End Session Confirmation Modal */}
      <AdminDialog
        open={confirmEndOpen}
        onClose={() => setConfirmEndOpen(false)}
        title="End Live Session Now?"
        description="Players will immediately lose answer submission access and be routed to their Summary & Redemption Pass."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Ending <strong>{selectedSession?.name}</strong> sets the server cutoff immediately. You can still re-open it using &ldquo;Re-open (+5 mins)&rdquo; if needed.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmEndOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={() =>
                selectedSession && void runSessionAction(selectedSession.id, "end")
              }
              className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {mutating ? "Ending..." : "Confirm End Session"}
            </button>
          </div>
        </div>
      </AdminDialog>

      {/* Delete Draft Confirmation Modal */}
      <AdminDialog
        open={Boolean(confirmDeleteSession)}
        onClose={() => setConfirmDeleteSession(null)}
        title="Delete Draft Session?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Permanently delete draft session <strong>{confirmDeleteSession?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmDeleteSession(null)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleDeleteDraft()}
              className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {mutating ? "Deleting..." : "Delete Draft"}
            </button>
          </div>
        </div>
      </AdminDialog>
    </div>
  );
}
