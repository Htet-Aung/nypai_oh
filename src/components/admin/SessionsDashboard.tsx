"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  Clock,
  Copy,
  DatabaseBackup,
  ExternalLink,
  Flag,
  LifeBuoy,
  Loader2,
  MapPin,
  Monitor,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
} from "lucide-react";
import type {
  AdminBoothDTO,
  AdminPlayerSummaryDTO,
  AdminSessionSummaryDTO,
  PublicSessionDTO,
  ReconnectTokenResponseDTO,
} from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { PlayerRunStatusBadge, SessionStatusBadge } from "@/components/admin/Badge";
import { PlayerRescueModal } from "@/components/admin/PlayerRescueModal";
import { ReconnectQrModal } from "@/components/admin/ReconnectQrModal";
import {
  adminFetch,
  formatCountdown,
  formatDateTime,
  formatTimeOnly,
} from "@/components/admin/admin-fetch";

interface SessionsPayload {
  serverNow: number;
  sessions: AdminSessionSummaryDTO[];
}

interface PlayersPayload {
  serverNow: number;
  session: PublicSessionDTO;
  players: AdminPlayerSummaryDTO[];
}

function toLocalDateTimeInputValue(epochMs: number | null | undefined): string {
  if (!epochMs) return "";
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInputValue(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function SessionsDashboard() {
  const [data, setData] = useState<SessionsPayload | null>(null);
  const [booths, setBooths] = useState<AdminBoothDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Players list state
  const [players, setPlayers] = useState<AdminPlayerSummaryDTO[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerStatusFilter, setPlayerStatusFilter] = useState("all");

  // Create Session Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newReturnRoom, setNewReturnRoom] = useState("SIT Block L, Level 3 — Auditorium L301");
  const [newDuration, setNewDuration] = useState(45);
  const [newBuffer, setNewBuffer] = useState(15);
  const [newReturnByLocal, setNewReturnByLocal] = useState("");
  const [newJoinCode, setNewJoinCode] = useState("");

  // Edit Room Settings Modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editReturnRoom, setEditReturnRoom] = useState("");
  const [editDuration, setEditDuration] = useState(45);
  const [editBuffer, setEditBuffer] = useState(15);
  const [editReturnByLocal, setEditReturnByLocal] = useState("");

  // Confirmations
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] =
    useState<AdminSessionSummaryDTO | null>(null);

  // Player Timer Adjust Modal
  const [timerModalPlayer, setTimerModalPlayer] = useState<AdminPlayerSummaryDTO | null>(null);
  const [timerAction, setTimerAction] = useState<"pause" | "resume" | "adjust">("adjust");
  const [timerDeltaMinutes, setTimerDeltaMinutes] = useState(5);
  const [timerReason, setTimerReason] = useState("");
  const [timerRespectCutoff, setTimerRespectCutoff] = useState(false);

  // Reconnect QR & Rescue Modals
  const [reconnectData, setReconnectData] = useState<ReconnectTokenResponseDTO | null>(null);
  const [rescueModalOpen, setRescueModalOpen] = useState(false);
  const [rescueTargetPlayer, setRescueTargetPlayer] =
    useState<AdminPlayerSummaryDTO | null>(null);

  // Clock sync
  const clockOffsetRef = useRef(0);
  const [tickNow, setTickNow] = useState(() => Date.now());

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
        res.data.sessions[0];
      return preferred?.id ?? "";
    });
  }, []);

  const fetchBooths = useCallback(async () => {
    const res = await adminFetch<AdminBoothDTO[]>("/api/admin/booths");
    if (res.ok) {
      setBooths(res.data);
    }
  }, []);

  const fetchPlayers = useCallback(
    async (sid: string, showSpinner = false) => {
      if (!sid) return;
      if (showSpinner) setPlayersLoading(true);
      const params = new URLSearchParams();
      if (playerSearch.trim()) params.set("search", playerSearch.trim());
      if (playerStatusFilter !== "all") params.set("status", playerStatusFilter);

      const res = await adminFetch<PlayersPayload>(
        `/api/admin/sessions/${encodeURIComponent(sid)}/players?${params.toString()}`
      );
      if (showSpinner) setPlayersLoading(false);
      if (!res.ok) return;

      clockOffsetRef.current = res.data.serverNow - Date.now();
      setPlayers(res.data.players);
    },
    [playerSearch, playerStatusFilter]
  );

  useEffect(() => {
    void fetchSessions();
    void fetchBooths();
  }, [fetchSessions, fetchBooths]);

  const selectedSession = useMemo(() => {
    if (!data) return null;
    return data.sessions.find((s) => s.id === selectedId) ?? data.sessions[0] ?? null;
  }, [data, selectedId]);

  useEffect(() => {
    if (!selectedSession?.id) return;
    void fetchPlayers(selectedSession.id, true);
  }, [selectedSession?.id, fetchPlayers]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSessions();
        if (selectedSession?.id) {
          void fetchPlayers(selectedSession.id, false);
        }
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchSessions, fetchPlayers, selectedSession?.id]);

  useEffect(() => {
    const tick = setInterval(() => {
      setTickNow(Date.now() + clockOffsetRef.current);
    }, 250);
    return () => clearInterval(tick);
  }, []);

  async function runSessionAction(
    sessionId: string,
    action: "activate" | "end" | "reopen" | "extend_cutoff",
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
    await fetchPlayers(sessionId, false);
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
        returnRoomLocation: newReturnRoom,
        playerDurationMinutes: newDuration,
        walkBackBufferMinutes: newBuffer,
        returnByAt: fromLocalDateTimeInputValue(newReturnByLocal),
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
    setNewJoinCode("");
    setNewReturnByLocal("");
    setSelectedId(res.data.id);
    setNoticeMsg(`Created session "${res.data.name}" (${res.data.joinCode}).`);
    await fetchSessions();
  }

  function openRoomSettingsModal() {
    if (!selectedSession) return;
    setEditName(selectedSession.name);
    setEditReturnRoom(selectedSession.returnRoomLocation);
    setEditDuration(selectedSession.playerDurationMinutes);
    setEditBuffer(selectedSession.walkBackBufferMinutes);
    setEditReturnByLocal(toLocalDateTimeInputValue(selectedSession.returnByAt));
    setSettingsOpen(true);
  }

  async function handleSaveRoomSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedSession || mutating) return;
    setMutating(true);
    setErrorMsg(null);

    const res = await adminFetch<{ serverNow: number }>(
      `/api/admin/sessions/${selectedSession.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          action: "update_settings",
          name: editName.trim(),
          returnRoomLocation: editReturnRoom.trim(),
          playerDurationMinutes: editDuration,
          walkBackBufferMinutes: editBuffer,
          returnByAt: fromLocalDateTimeInputValue(editReturnByLocal),
        }),
      }
    );

    setMutating(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setSettingsOpen(false);
    setNoticeMsg("Room settings and cutoff updated.");
    await fetchSessions();
    await fetchPlayers(selectedSession.id, false);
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

  function openTimerModal(
    player: AdminPlayerSummaryDTO,
    action: "pause" | "resume" | "adjust",
    defaultDelta = 5
  ) {
    setTimerModalPlayer(player);
    setTimerAction(action);
    setTimerDeltaMinutes(defaultDelta);
    setTimerRespectCutoff(false);
    if (action === "pause") {
      setTimerReason("Facilitator paused timer during troubleshooting");
    } else if (action === "resume") {
      setTimerReason("Facilitator resumed player timer");
    } else {
      setTimerReason(
        defaultDelta > 0
          ? `Facilitator granted +${defaultDelta}m extra time`
          : `Facilitator adjusted timer by ${defaultDelta}m`
      );
    }
  }

  async function handleQuickTimerAction(
    player: AdminPlayerSummaryDTO,
    action: "pause" | "resume" | "adjust",
    deltaMinutes?: number,
    reasonOverride?: string
  ) {
    if (mutating) return;
    setMutating(true);
    setErrorMsg(null);

    const reason =
      reasonOverride ??
      (action === "pause"
        ? "Facilitator paused player timer"
        : action === "resume"
          ? "Facilitator resumed player timer"
          : `Facilitator adjusted timer by ${deltaMinutes}m`);

    const res = await adminFetch<{ serverNow: number; player: AdminPlayerSummaryDTO }>(
      `/api/admin/players/${player.id}/timer`,
      {
        method: "PATCH",
        body: JSON.stringify({
          action,
          deltaMinutes,
          reason,
          respectHardCutoff: timerRespectCutoff,
        }),
      }
    );

    setMutating(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setTimerModalPlayer(null);
    setNoticeMsg(
      `Updated #${res.data.player.playerCode} (${res.data.player.nickname}) — ${res.data.player.runStatus}.`
    );
    if (selectedSession) {
      await Promise.all([fetchSessions(), fetchPlayers(selectedSession.id, false)]);
    }
  }

  async function handleGenerateReconnectQr(player: AdminPlayerSummaryDTO) {
    if (mutating) return;
    setMutating(true);
    setErrorMsg(null);

    const res = await adminFetch<ReconnectTokenResponseDTO>(
      `/api/admin/players/${player.id}/reconnect-token`,
      { method: "POST" }
    );

    setMutating(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setReconnectData(res.data);
  }

  async function copyJoinCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  }

  const cutoffRemainingMs =
    selectedSession?.hardPlayCutoffAt != null
      ? Math.max(0, selectedSession.hardPlayCutoffAt - tickNow)
      : null;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Live Operations &amp; Player Rescue Console
          </h1>
          <p className="text-sm text-slate-600">
            Manage room return cutoffs, monitor staggered player timers, pause/extend runs, and issue 1-click reconnect or fresh rescue QRs.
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
            onClick={() => {
              void fetchSessions();
              if (selectedSession) void fetchPlayers(selectedSession.id, false);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>

          <a
            href="/api/admin/backup"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <DatabaseBackup className="h-4 w-4 text-blue-600" aria-hidden="true" />
            DB Snapshot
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
            Click &ldquo;Create Session&rdquo; to set up an Open House session.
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
                  <span>Personal Run: {selectedSession.playerDurationMinutes}m</span>
                  <span>• Walk Buffer: {selectedSession.walkBackBufferMinutes}m</span>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    Return Room:{" "}
                    <strong className="text-slate-900">
                      {selectedSession.returnRoomLocation}
                    </strong>
                  </span>
                  <span>
                    Return By:{" "}
                    <strong className="text-slate-900">
                      {selectedSession.returnByAt
                        ? formatDateTime(selectedSession.returnByAt)
                        : "Open-ended (no cutoff)"}
                    </strong>
                  </span>
                  {selectedSession.hardPlayCutoffAt ? (
                    <span>
                      Play Cutoff:{" "}
                      <strong className="text-rose-700">
                        {formatTimeOnly(selectedSession.hardPlayCutoffAt)}
                      </strong>
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-950 px-6 py-3 text-center text-white">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {cutoffRemainingMs !== null ? "Time to Hard Play Cutoff" : "Personal Run Length"}
                </p>
                <p
                  className={`font-mono text-4xl font-black tracking-tight ${
                    cutoffRemainingMs !== null && cutoffRemainingMs <= 3 * 60_000
                      ? "text-rose-400"
                      : cutoffRemainingMs !== null && cutoffRemainingMs <= 10 * 60_000
                        ? "text-amber-300"
                        : "text-white"
                  }`}
                >
                  {cutoffRemainingMs !== null
                    ? formatCountdown(cutoffRemainingMs)
                    : `${String(selectedSession.playerDurationMinutes).padStart(2, "0")}:00`}
                </p>
              </div>
            </div>

            {/* Lifecycle & Room Cutoff Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {selectedSession.status === "draft" ? (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => void runSessionAction(selectedSession.id, "activate")}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Activate Session
                  </button>
                ) : null}

                {selectedSession.status === "ended" ? (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => void runSessionAction(selectedSession.id, "reopen")}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Reopen Session
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={openRoomSettingsModal}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  Room &amp; Cutoff Settings
                </button>

                {selectedSession.returnByAt !== null ? (
                  <>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        void runSessionAction(selectedSession.id, "extend_cutoff", 10)
                      }
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Cutoff +10m
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        void runSessionAction(selectedSession.id, "extend_cutoff", -5)
                      }
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Cutoff -5m
                    </button>
                  </>
                ) : null}

                {selectedSession.status === "active" ? (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => setConfirmEndOpen(true)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    <Flag className="h-4 w-4" aria-hidden="true" />
                    End Session
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/projector?sessionId=${encodeURIComponent(selectedSession.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-4 text-sm font-bold text-blue-900 hover:bg-blue-100"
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

            {/* Live v2 Telemetry Cards */}
            <div className="mt-6 grid gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Joined
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {selectedSession.telemetry.totalPlayers}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSession.telemetry.notStartedCount} pre-start
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Running Now
                </p>
                <p className="mt-1 text-2xl font-black text-emerald-700">
                  {selectedSession.telemetry.runningCount}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSession.telemetry.pausedCount} paused
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Waiting Room
                </p>
                <p className="mt-1 text-2xl font-black text-blue-700">
                  {selectedSession.telemetry.inWaitingRoomCount}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSession.telemetry.endedCount} ended
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Redeemed
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {selectedSession.telemetry.redeemedCount}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSession.telemetry.supersededCount} superseded
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  Flagged Grades
                </p>
                <p className="mt-1 text-2xl font-black text-amber-700">
                  {selectedSession.telemetry.flaggedCount}
                </p>
                <Link href="/admin/grading" className="text-[11px] font-semibold text-blue-600 hover:underline">
                  Review Queue →
                </Link>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Pending AI
                </p>
                <p className="mt-1 text-2xl font-black text-rose-700">
                  {selectedSession.telemetry.pendingReviewCount}
                </p>
                <Link href="/admin/grading" className="text-[11px] font-semibold text-blue-600 hover:underline">
                  Override Queue →
                </Link>
              </div>
            </div>
          </section>

          {/* Live Players & 4-Layer Rescue Table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Live Players &amp; Rescue Controls
                </h2>
                <p className="text-xs text-slate-500">
                  Pause/resume timers, grant extra minutes, generate 1-click reconnect QRs, or provision fresh rescue runs.
                </p>
              </div>

              <button
                type="button"
                disabled={selectedSession.status === "ended"}
                onClick={() => {
                  setRescueTargetPlayer(null);
                  setRescueModalOpen(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50"
              >
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                Provision Fresh Rescue Run
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-56 flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search 4-digit ID, nickname, or rescue note..."
                  className="min-h-10 w-full rounded-xl border border-slate-300 pr-3 pl-9 text-sm"
                />
              </div>

              <select
                aria-label="Filter players by status"
                value={playerStatusFilter}
                onChange={(e) => setPlayerStatusFilter(e.target.value)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="running">Running</option>
                <option value="paused">Paused</option>
                <option value="not_started">Pre-Start (Not Started)</option>
                <option value="ended">Finished / Ended</option>
                <option value="waiting_room">In Waiting Room</option>
                <option value="superseded">Superseded</option>
              </select>
            </div>

            <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200">
              {playersLoading && players.length === 0 ? (
                <div className="flex items-center justify-center p-10 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading players...
                </div>
              ) : players.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No participants match the current filter.
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-3.5 py-2.5">Player</th>
                      <th scope="col" className="px-3.5 py-2.5">Status</th>
                      <th scope="col" className="px-3.5 py-2.5">Remaining</th>
                      <th scope="col" className="px-3.5 py-2.5">Progress &amp; Score</th>
                      <th scope="col" className="px-3.5 py-2.5">Tier / Flags</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {players.map((p) => {
                      const liveRemainingMs =
                        p.runStatus === "running" && p.runEndsAt !== null
                          ? Math.max(0, p.runEndsAt - tickNow)
                          : p.remainingMs;

                      return (
                        <tr
                          key={p.id}
                          className={
                            p.runStatus === "superseded" ? "bg-slate-50/70 opacity-70" : "hover:bg-slate-50"
                          }
                        >
                          <th scope="row" className="px-3.5 py-3 align-top">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                                #{p.playerCode}
                              </span>
                              <span className="font-bold text-slate-900">{p.nickname}</span>
                            </div>
                            {p.rescueReason ? (
                              <p className="mt-1 max-w-xs text-xs text-amber-800">
                                Rescue: {p.rescueReason}
                              </p>
                            ) : null}
                          </th>

                          <td className="px-3.5 py-3 align-top">
                            <div className="flex flex-col items-start gap-1">
                              <PlayerRunStatusBadge status={p.runStatus} />
                              {p.inWaitingRoom && p.runStatus !== "superseded" ? (
                                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                                  In Waiting Room
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-3.5 py-3 align-top font-mono font-bold text-slate-900">
                            {p.runStatus === "superseded"
                              ? "—"
                              : p.runStatus === "ended"
                                ? "00:00"
                                : formatCountdown(liveRemainingMs)}
                          </td>

                          <td className="px-3.5 py-3 align-top">
                            <p className="font-bold text-slate-900">
                              {p.totalPoints} pts
                            </p>
                            <p className="text-xs text-slate-600">
                              {p.solvedCount} / {p.totalAssignedBooths} booths • {p.aiAssistedCluesCount} AI hints
                            </p>
                            {p.seededPoints > 0 || p.seededSolvedCount > 0 ? (
                              <p className="text-[11px] font-semibold text-amber-700">
                                Seeded: {p.seededPoints} pts ({p.seededSolvedCount} booths)
                              </p>
                            ) : null}
                          </td>

                          <td className="px-3.5 py-3 align-top text-xs">
                            <p className="font-semibold text-slate-800">
                              {p.currentTierName ?? "No Tier Yet"}
                            </p>
                            {p.redeemedAt ? (
                              <p className="mt-0.5 font-bold text-emerald-700">
                                Claimed ({p.redeemedTierName})
                              </p>
                            ) : null}
                          </td>

                          <td className="px-3.5 py-3 text-right align-top">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {p.runStatus === "running" ? (
                                <button
                                  type="button"
                                  disabled={mutating}
                                  onClick={() => openTimerModal(p, "pause")}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                                >
                                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                  Pause
                                </button>
                              ) : null}

                              {p.runStatus === "paused" ? (
                                <button
                                  type="button"
                                  disabled={mutating}
                                  onClick={() => openTimerModal(p, "resume")}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                                >
                                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                  Resume
                                </button>
                              ) : null}

                              {p.runStatus !== "superseded" ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={mutating}
                                    onClick={() =>
                                      void handleQuickTimerAction(
                                        p,
                                        "adjust",
                                        5,
                                        `Quick +5m extension for #${p.playerCode}`
                                      )
                                    }
                                    className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                                  >
                                    +5m
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mutating}
                                    onClick={() => openTimerModal(p, "adjust", 5)}
                                    title="Custom timer adjust"
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                                    Adjust
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mutating}
                                    onClick={() => void handleGenerateReconnectQr(p)}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 text-xs font-bold text-blue-900 hover:bg-blue-100"
                                  >
                                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                    QR
                                  </button>
                                  <button
                                    type="button"
                                    disabled={selectedSession.status === "ended"}
                                    onClick={() => {
                                      setRescueTargetPlayer(p);
                                      setRescueModalOpen(true);
                                    }}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-50"
                                  >
                                    <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
                                    Rescue
                                  </button>
                                </>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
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
                        {s.telemetry.totalPlayers} players • {s.telemetry.runningCount} running •{" "}
                        {s.telemetry.inWaitingRoomCount} waiting • {s.telemetry.redeemedCount} claimed
                      </p>
                    </button>

                    {s.status === "draft" && s.telemetry.totalPlayers === 0 ? (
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
        description="Set up a new Open House room session with personal run duration, return room, and hard cutoff."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <div>
            <label
              htmlFor="new-session-name"
              className="mb-1 block text-sm font-semibold text-slate-800"
            >
              Session Name *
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
              placeholder="e.g. Open House 2027 — Afternoon Run"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="new-session-room"
              className="mb-1 block text-sm font-semibold text-slate-800"
            >
              Return Room Location *
            </label>
            <input
              id="new-session-room"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={newReturnRoom}
              onChange={(e) => setNewReturnRoom(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-session-duration"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Personal Duration (mins)
              </label>
              <input
                id="new-session-duration"
                type="number"
                min={5}
                max={180}
                required
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value) || 45)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="new-session-buffer"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Walk-Back Buffer (mins)
              </label>
              <input
                id="new-session-buffer"
                type="number"
                min={0}
                max={120}
                required
                value={newBuffer}
                onChange={(e) => setNewBuffer(Math.max(0, Number(e.target.value) || 0))}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-session-return-by"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Return-By Deadline (Optional)
              </label>
              <input
                id="new-session-return-by"
                type="datetime-local"
                value={newReturnByLocal}
                onChange={(e) => setNewReturnByLocal(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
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
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm uppercase text-slate-900"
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

      {/* Edit Room & Cutoff Settings Modal */}
      <AdminDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Room & Cutoff Settings"
        description="Hard Play Cutoff is computed automatically as Return-By Time minus Walk-Back Buffer."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveRoomSettings} className="space-y-4">
          <div>
            <label
              htmlFor="edit-session-name"
              className="mb-1 block text-sm font-semibold text-slate-800"
            >
              Session Name *
            </label>
            <input
              id="edit-session-name"
              required
              minLength={2}
              maxLength={100}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-return-room"
              className="mb-1 block text-sm font-semibold text-slate-800"
            >
              Return Room Location *
            </label>
            <input
              id="edit-return-room"
              required
              minLength={2}
              maxLength={200}
              value={editReturnRoom}
              onChange={(e) => setEditReturnRoom(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-duration"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Personal Duration (mins)
              </label>
              <input
                id="edit-duration"
                type="number"
                min={5}
                max={180}
                required
                value={editDuration}
                onChange={(e) => setEditDuration(Number(e.target.value) || 45)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="edit-buffer"
                className="mb-1 block text-sm font-semibold text-slate-800"
              >
                Walk-Back Buffer (mins)
              </label>
              <input
                id="edit-buffer"
                type="number"
                min={0}
                max={120}
                required
                value={editBuffer}
                onChange={(e) => setEditBuffer(Math.max(0, Number(e.target.value) || 0))}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="edit-return-by"
                className="text-sm font-semibold text-slate-800"
              >
                Return-By Deadline
              </label>
              {editReturnByLocal ? (
                <button
                  type="button"
                  onClick={() => setEditReturnByLocal("")}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear Deadline (Open-Ended)
                </button>
              ) : null}
            </div>
            <input
              id="edit-return-by"
              type="datetime-local"
              value={editReturnByLocal}
              onChange={(e) => setEditReturnByLocal(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutating}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {mutating ? "Saving..." : "Save Room Settings"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Player Timer Action Modal */}
      <AdminDialog
        open={Boolean(timerModalPlayer)}
        onClose={() => setTimerModalPlayer(null)}
        title={
          timerAction === "pause"
            ? "Pause Player Timer"
            : timerAction === "resume"
              ? "Resume Player Timer"
              : "Adjust Player Timer"
        }
        description={
          timerModalPlayer
            ? `#${timerModalPlayer.playerCode} (${timerModalPlayer.nickname}) — Current status: ${timerModalPlayer.runStatus}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {timerModalPlayer ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleQuickTimerAction(
                timerModalPlayer,
                timerAction,
                timerAction === "adjust" ? timerDeltaMinutes : undefined,
                timerReason.trim()
              );
            }}
            className="space-y-4"
          >
            {timerAction === "adjust" ? (
              <div>
                <label
                  htmlFor="timer-delta-mins"
                  className="mb-1 block text-xs font-bold uppercase text-slate-600"
                >
                  Delta Minutes (positive adds time, negative subtracts)
                </label>
                <input
                  id="timer-delta-mins"
                  type="number"
                  required
                  min={-120}
                  max={180}
                  value={timerDeltaMinutes}
                  onChange={(e) => setTimerDeltaMinutes(Number(e.target.value) || 0)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
            ) : null}

            {timerAction === "resume" ? (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={timerRespectCutoff}
                  onChange={(e) => setTimerRespectCutoff(e.target.checked)}
                  className="h-4 w-4 accent-slate-900"
                />
                Cap resumed end time at room Hard Play Cutoff
              </label>
            ) : null}

            <div>
              <label
                htmlFor="timer-reason"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Audit Reason *
              </label>
              <input
                id="timer-reason"
                required
                minLength={3}
                maxLength={300}
                value={timerReason}
                onChange={(e) => setTimerReason(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTimerModalPlayer(null)}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mutating || (timerAction === "adjust" && timerDeltaMinutes === 0)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                {mutating ? "Applying..." : "Apply Timer Update"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminDialog>

      {/* End Session Confirmation Modal */}
      <AdminDialog
        open={confirmEndOpen}
        onClose={() => setConfirmEndOpen(false)}
        title="End Live Session Now?"
        description="Players will no longer be able to submit new quest answers and can view their Summary & Return Pass."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Ending <strong>{selectedSession?.name}</strong> marks the room session as ended. You can still reopen it anytime if needed.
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

      {/* 1-Click Reconnect QR Modal */}
      <ReconnectQrModal
        open={Boolean(reconnectData)}
        onClose={() => setReconnectData(null)}
        data={reconnectData}
      />

      {/* Fresh Rescue Run Modal */}
      {selectedSession ? (
        <PlayerRescueModal
          open={rescueModalOpen}
          onClose={() => {
            setRescueModalOpen(false);
            setRescueTargetPlayer(null);
          }}
          session={selectedSession}
          booths={booths}
          players={players}
          initialSupersedePlayer={rescueTargetPlayer}
          onCreated={(res) => {
            setNoticeMsg(
              `Provisioned Rescue Run #${res.player.playerCode} (${res.player.nickname}).`
            );
            void fetchSessions();
            void fetchPlayers(selectedSession.id, false);
          }}
        />
      ) : null}
    </div>
  );
}
