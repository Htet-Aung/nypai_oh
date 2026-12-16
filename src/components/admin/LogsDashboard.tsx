"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import type {
  AdminAiMessageLogDTO,
  AdminAuditLogDTO,
  AdminParticipantLogDTO,
  AdminSessionSummaryDTO,
  AdminSubmissionLogDTO,
} from "@/types/api";
import { AiChannelBadge, PlayerRunStatusBadge } from "@/components/admin/Badge";
import { adminFetch, formatDateTime } from "@/components/admin/admin-fetch";

type LogTab = "participants" | "submissions" | "ai" | "audit";

interface LogsResponse {
  serverNow: number;
  tab: LogTab;
  totalCount: number;
  items: unknown[];
}

export function LogsDashboard() {
  const [tab, setTab] = useState<LogTab>("participants");
  const [sessions, setSessions] = useState<AdminSessionSummaryDTO[]>([]);
  const [sessionId, setSessionId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [totalCount, setTotalCount] = useState(0);
  const [items, setItems] = useState<unknown[]>([]);

  useEffect(() => {
    async function loadSessions() {
      const res = await adminFetch<{ sessions: AdminSessionSummaryDTO[] }>(
        "/api/admin/sessions"
      );
      if (res.ok) {
        setSessions(res.data.sessions);
      }
    }
    void loadSessions();
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      tab,
      sessionId,
      limit: "250",
    });
    if (appliedSearch.trim()) {
      params.set("search", appliedSearch.trim());
    }

    const res = await adminFetch<LogsResponse>(`/api/admin/logs?${params.toString()}`);
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setErrorMsg(null);
    setTotalCount(res.data.totalCount);
    setItems(res.data.items);
  }, [tab, sessionId, appliedSearch]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  function buildExportHref(exportType: LogTab): string {
    const params = new URLSearchParams({ type: exportType, sessionId });
    if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
    return `/api/admin/logs/export?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Logs &amp; Reporting</h1>
          <p className="text-sm text-slate-600">
            Inspect v2 participant scores, submission rubric audits, AI hints/grading/party transcripts, staff audit logs, UTF-8 CSVs, and full 13-table JSON snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/backup"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <DatabaseBackup className="h-4 w-4 text-blue-600" aria-hidden="true" />
            13-Table DB Snapshot
          </a>

          <a
            href={buildExportHref("participants")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Participants CSV
          </a>

          <a
            href={buildExportHref("submissions")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Submissions CSV
          </a>

          <a
            href={buildExportHref("ai")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            AI Logs CSV
          </a>

          <a
            href={buildExportHref("audit")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Audit CSV
          </a>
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

      {/* Filter & Tab Controls */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Log tables"
            className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {(
              [
                ["participants", "Participants"],
                ["submissions", "Submissions"],
                ["ai", "AI Messages"],
                ["audit", "Staff Audit"],
              ] as Array<[LogTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-10 rounded-lg px-4 text-sm font-bold transition ${
                  tab === key
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-xs font-semibold text-slate-500">
            Showing {items.length} of {totalCount} records
          </span>
        </div>

        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(search);
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-52 flex-1">
              <label
                htmlFor="logs-session-filter"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Filter by Session
              </label>
              <select
                id="logs-session-filter"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="all">All Sessions</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.joinCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-64 flex-[2]">
              <label
                htmlFor="logs-search"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Search (Player ID, Nickname, Course, Action)
              </label>
              <input
                id="logs-search"
                type="search"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (!val.trim()) setAppliedSearch("");
                }}
                placeholder="e.g. 1042, Alex, C54, PLAYER_RESCUE_RUN..."
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Search
            </button>

            <button
              type="button"
              onClick={() => void fetchLogs()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
          </form>
        </search>
      </section>

      {/* Data Table */}
      <div
        tabIndex={0}
        role="region"
        aria-label={`${tab} log table`}
        className="max-h-[65vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
      >
        {loading ? (
          <div className="flex items-center justify-center p-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading logs...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No matching log records found.
          </div>
        ) : tab === "participants" ? (
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Participant progress and score records</caption>
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Player ID</th>
                <th scope="col" className="px-4 py-3">Nickname</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Points</th>
                <th scope="col" className="px-4 py-3">Solved</th>
                <th scope="col" className="px-4 py-3">AI Hints</th>
                <th scope="col" className="px-4 py-3">Calculated Tier</th>
                <th scope="col" className="px-4 py-3">Redeemed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(items as AdminParticipantLogDTO[]).map((row) => (
                <tr key={row.playerId} className="hover:bg-slate-50">
                  <th scope="row" className="px-4 py-3 font-mono font-bold text-slate-900">
                    #{row.playerCode}
                  </th>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{row.nickname}</p>
                    <p className="text-xs text-slate-500">{row.sessionName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <PlayerRunStatusBadge status={row.runStatus} />
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">
                    {row.totalPoints}
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-700">
                    {row.solvedBeforeCutoffCount}
                  </td>
                  <td className="px-4 py-3 font-semibold text-amber-700">
                    {row.aiAssistedCluesCount}
                  </td>
                  <td className="px-4 py-3">
                    {row.currentTierName ? (
                      <span className="font-semibold text-slate-900">{row.currentTierName}</span>
                    ) : (
                      <span className="text-slate-400">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.redeemedAt ? (
                      <span className="text-xs font-semibold text-emerald-800">
                        {formatDateTime(row.redeemedAt)}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Unclaimed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === "submissions" ? (
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Answer submission attempt logs</caption>
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Time</th>
                <th scope="col" className="px-4 py-3">Player</th>
                <th scope="col" className="px-4 py-3">Booth &amp; Prompt</th>
                <th scope="col" className="px-4 py-3">Grading</th>
                <th scope="col" className="px-4 py-3">Points</th>
                <th scope="col" className="px-4 py-3">Flag</th>
                <th scope="col" className="px-4 py-3">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(items as AdminSubmissionLogDTO[]).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <th scope="row" className="px-4 py-3 font-semibold text-slate-900">
                    <span className="font-mono">#{row.playerCode}</span> {row.playerNickname}
                  </th>
                  <td className="px-4 py-3">
                    <span className="mr-1.5 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-bold text-white">
                      {row.courseCode}
                    </span>
                    <span className="font-medium text-slate-800">{row.promptTitle}</span>
                    <span className="ml-1.5 font-mono text-xs text-slate-500">
                      ({row.questionType} #{row.attemptNumber})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {row.isCorrect ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {row.gradingStatus}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                        <XCircle className="h-4 w-4" aria-hidden="true" /> {row.gradingStatus}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                    {row.pointsAwarded} pts (q={row.qualityScore.toFixed(2)})
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {row.flagStatus}
                  </td>
                  <td
                    className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-600"
                    title={row.submittedPayloadJson}
                  >
                    {row.submittedPayloadJson}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === "ai" ? (
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Gemini AI hint, grading, and party messages</caption>
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Time</th>
                <th scope="col" className="px-4 py-3">Player</th>
                <th scope="col" className="px-4 py-3">Course</th>
                <th scope="col" className="px-4 py-3">Channel</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Latency</th>
                <th scope="col" className="px-4 py-3">Content</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(items as AdminAiMessageLogDTO[]).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                    {row.playerCode ? (
                      <>
                        <span className="font-mono">#{row.playerCode}</span>{" "}
                        {row.playerNickname}
                      </>
                    ) : (
                      <span className="text-slate-500">Batch / Room</span>
                    )}
                  </th>
                  <td className="px-4 py-3 font-mono font-bold text-slate-800">
                    {row.courseCode ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <AiChannelBadge channel={row.channel} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs uppercase text-slate-600">
                    {row.role}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {row.latencyMs !== null ? `${row.latencyMs}ms` : "—"}
                  </td>
                  <td className="max-w-md px-4 py-3 text-xs text-slate-800">
                    {row.content}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Staff and admin audit logs</caption>
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Time</th>
                <th scope="col" className="px-4 py-3">Actor Role</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Target ID</th>
                <th scope="col" className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(items as AdminAuditLogDTO[]).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                      {row.actorRole}
                    </span>
                  </td>
                  <th scope="row" className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                    {row.action}
                  </th>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {row.targetId ?? "—"}
                  </td>
                  <td
                    className="max-w-md truncate px-4 py-3 font-mono text-xs text-slate-600"
                    title={row.detailsJson}
                  >
                    {row.detailsJson}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
