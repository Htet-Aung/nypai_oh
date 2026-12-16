"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Check, Copy, LifeBuoy, Loader2, ShieldAlert } from "lucide-react";
import type {
  AdminBoothDTO,
  AdminPlayerSummaryDTO,
  PublicSessionDTO,
  RescuePlayerResponseDTO,
} from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { adminFetch } from "@/components/admin/admin-fetch";

interface PlayerRescueModalProps {
  open: boolean;
  onClose: () => void;
  session: PublicSessionDTO;
  booths: AdminBoothDTO[];
  players: AdminPlayerSummaryDTO[];
  initialSupersedePlayer?: AdminPlayerSummaryDTO | null;
  onCreated: (res: RescuePlayerResponseDTO) => void;
}

export function PlayerRescueModal({
  open,
  onClose,
  session,
  booths,
  players,
  initialSupersedePlayer,
  onCreated,
}: PlayerRescueModalProps) {
  const [nickname, setNickname] = useState("");
  const [remainingMinutes, setRemainingMinutes] = useState(14);
  const [seededSolvedCount, setSeededSolvedCount] = useState(0);
  const [seededPoints, setSeededPoints] = useState(0);
  const [excludedBoothIds, setExcludedBoothIds] = useState<string[]>([]);
  const [supersedePlayerId, setSupersedePlayerId] = useState<string>("");
  const [respectHardCutoff, setRespectHardCutoff] = useState(false);
  const [reason, setReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<
    (RescuePlayerResponseDTO & { excludedBoothCount?: number; assignedBoothCount?: number }) | null
  >(null);
  const [copied, setCopied] = useState(false);

  const defaultPtsPerSolved = session.scoringConfig.pointsPerRescueSolvedDefault || 85;

  useEffect(() => {
    if (!open) return;
    setCreatedResult(null);
    setErrorMsg(null);
    setCopied(false);

    if (initialSupersedePlayer) {
      setNickname(initialSupersedePlayer.nickname);
      const minsLeft = Math.max(
        1,
        Math.round(initialSupersedePlayer.remainingMs / 60_000) || 14
      );
      setRemainingMinutes(minsLeft);
      setSeededSolvedCount(initialSupersedePlayer.solvedCount);
      setSeededPoints(initialSupersedePlayer.totalPoints);
      setSupersedePlayerId(initialSupersedePlayer.id);
      setReason(
        `Rescue replacement for #${initialSupersedePlayer.playerCode} (${initialSupersedePlayer.nickname})`
      );
    } else {
      setNickname("");
      setRemainingMinutes(14);
      setSeededSolvedCount(0);
      setSeededPoints(0);
      setSupersedePlayerId("");
      setReason("");
    }
    setExcludedBoothIds([]);
    setRespectHardCutoff(false);
  }, [open, initialSupersedePlayer]);

  function toggleBoothExclusion(boothId: string) {
    setExcludedBoothIds((prev) =>
      prev.includes(boothId) ? prev.filter((id) => id !== boothId) : [...prev, boothId]
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    const res = await adminFetch<
      RescuePlayerResponseDTO & {
        excludedBoothCount?: number;
        assignedBoothCount?: number;
      }
    >(`/api/admin/sessions/${session.id}/rescue-player`, {
      method: "POST",
      body: JSON.stringify({
        nickname: nickname.trim(),
        remainingMinutes,
        seededPoints,
        seededSolvedCount,
        excludedBoothIds,
        supersedePlayerId: supersedePlayerId || null,
        respectHardCutoff,
        reason: reason.trim(),
      }),
    });

    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setCreatedResult(res.data);
    onCreated(res.data);
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const fullRecoverUrl = createdResult ? `${origin}${createdResult.recoverUrl}` : "";

  async function handleCopy() {
    if (!fullRecoverUrl) return;
    try {
      await navigator.clipboard.writeText(fullRecoverUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  const activeBooths = booths.filter((b) => b.isActive);
  const nonSupersededPlayers = players.filter((p) => p.runStatus !== "superseded");

  return (
    <AdminDialog
      open={open}
      onClose={onClose}
      title={
        createdResult
          ? "Rescue Run Provisioned!"
          : "Provision Fresh Rescue Run"
      }
      description={
        createdResult
          ? "Have the student scan this QR code immediately. Their personal timer is already running."
          : "Spin up a fresh running player session with pre-seeded progress, excluded booths, and a custom timer."
      }
      maxWidthClass="max-w-2xl"
    >
      {createdResult ? (
        <div className="space-y-5 text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-1.5 text-sm font-bold text-emerald-950">
            <LifeBuoy className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            New ID: #{createdResult.player.playerCode} ({createdResult.player.nickname}) •{" "}
            {Math.round(createdResult.player.allocatedDurationMs / 60_000)}m timer
          </div>

          <div className="mx-auto inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <QRCodeSVG
              value={fullRecoverUrl}
              size={220}
              level="M"
              bgColor="#ffffff"
              fgColor="#0f172a"
            />
          </div>

          <div className="grid gap-3 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Seeded Points</p>
              <p className="mt-0.5 text-lg font-black text-slate-900">
                {createdResult.player.seededPoints} pts
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Seeded Solved</p>
              <p className="mt-0.5 text-lg font-black text-slate-900">
                {createdResult.player.seededSolvedCount} booths
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Remaining Booths</p>
              <p className="mt-0.5 text-lg font-black text-slate-900">
                {createdResult.assignedBoothCount ?? "—"} active
                {createdResult.excludedBoothCount
                  ? ` (${createdResult.excludedBoothCount} excluded)`
                  : ""}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Magic Recovery URL
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-800">
              {fullRecoverUrl}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Copied Link
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rescue-nickname"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Student Nickname *
              </label>
              <input
                id="rescue-nickname"
                required
                minLength={2}
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Ryan Lim"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label
                htmlFor="rescue-minutes"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Custom Remaining Timer (Minutes) *
              </label>
              <input
                id="rescue-minutes"
                type="number"
                required
                min={1}
                max={180}
                value={remainingMinutes}
                onChange={(e) =>
                  setRemainingMinutes(Math.max(1, Number(e.target.value) || 14))
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rescue-solved"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Pre-Seeded Solved Booths
              </label>
              <input
                id="rescue-solved"
                type="number"
                min={0}
                max={50}
                value={seededSolvedCount}
                onChange={(e) =>
                  setSeededSolvedCount(Math.max(0, Number(e.target.value) || 0))
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="rescue-points"
                  className="text-xs font-bold uppercase text-slate-600"
                >
                  Pre-Seeded Points
                </label>
                <button
                  type="button"
                  onClick={() => setSeededPoints(seededSolvedCount * defaultPtsPerSolved)}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Est. ({seededSolvedCount} × {defaultPtsPerSolved})
                </button>
              </div>
              <input
                id="rescue-points"
                type="number"
                min={0}
                max={50000}
                value={seededPoints}
                onChange={(e) => setSeededPoints(Math.max(0, Number(e.target.value) || 0))}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase text-slate-600">
              Exclude Already-Visited Booths (Optional)
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {activeBooths.map((booth) => {
                const checked = excludedBoothIds.includes(booth.id);
                return (
                  <label
                    key={booth.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      checked
                        ? "border-amber-400 bg-amber-50 text-amber-950"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBoothExclusion(booth.id)}
                      className="h-4 w-4 accent-slate-900"
                    />
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {booth.courseCode}
                    </span>
                    <span className="truncate">{booth.title}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rescue-supersede"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Supersede Broken Player Record (Optional)
              </label>
              <select
                id="rescue-supersede"
                value={supersedePlayerId}
                onChange={(e) => setSupersedePlayerId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">None — create standalone rescue run</option>
                {nonSupersededPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.playerCode} — {p.nickname} ({p.runStatus}, {p.totalPoints} pts)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={respectHardCutoff}
                  onChange={(e) => setRespectHardCutoff(e.target.checked)}
                  className="h-4 w-4 accent-slate-900"
                />
                Cap timer at room Hard Play Cutoff (unchecked = full {remainingMinutes}m)
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="rescue-reason"
              className="mb-1 block text-xs font-bold uppercase text-slate-600"
            >
              Audit Log Reason *
            </label>
            <input
              id="rescue-reason"
              required
              minLength={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Phone battery died after C43 & C54; issuing 14m rescue run"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Rescued runs start immediately in <strong>running</strong> state and write a{" "}
              <code className="font-mono">PLAYER_RESCUE_RUN</code> entry to the audit log.
              {supersedePlayerId
                ? " The selected previous record will be marked superseded and blocked from duplicate prize claims."
                : ""}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Provisioning...
                </>
              ) : (
                <>
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  Create Rescue Run &amp; Show QR
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </AdminDialog>
  );
}
