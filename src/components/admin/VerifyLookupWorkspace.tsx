"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Gift,
  HelpCircle,
  Loader2,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { PublicSessionDTO, StaffRole, VerifyLookupDTO } from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";
import {
  EligibilityBadge,
  PlayerRunStatusBadge,
  SessionStatusBadge,
  TierBadge,
} from "@/components/admin/Badge";
import { adminFetch, formatDateTime } from "@/components/admin/admin-fetch";

type VerifyLookupWithNote = VerifyLookupDTO & { redeemedByNote: string | null };

const NOTE_STORAGE_KEY = "dq_booth_verifier_note";

export function VerifyLookupWorkspace() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [role, setRole] = useState<StaffRole | null>(null);
  const [sessions, setSessions] = useState<PublicSessionDTO[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [playerCode, setPlayerCode] = useState("");
  const [boothNote, setBoothNote] = useState("");

  const [loadingInit, setLoadingInit] = useState(true);
  const [lookingUp, setLookingUp] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyLookupWithNote | null>(null);
  const [undoDialogOpen, setUndoDialogOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedNote = window.sessionStorage.getItem(NOTE_STORAGE_KEY);
      if (savedNote) setBoothNote(savedNote);
    }

    async function init() {
      const [meRes, sessionsRes] = await Promise.all([
        adminFetch<{ role: StaffRole }>("/api/admin/auth/me"),
        adminFetch<{ sessions: PublicSessionDTO[]; defaultSessionId: string | null }>(
          "/api/admin/verify/sessions"
        ),
      ]);

      if (meRes.ok) {
        setRole(meRes.data.role);
      }
      if (sessionsRes.ok) {
        setSessions(sessionsRes.data.sessions);
        if (sessionsRes.data.defaultSessionId) {
          setSelectedSessionId(sessionsRes.data.defaultSessionId);
        } else if (sessionsRes.data.sessions[0]) {
          setSelectedSessionId(sessionsRes.data.sessions[0].id);
        }
      } else {
        setErrorMsg(sessionsRes.message);
      }

      setLoadingInit(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }

    void init();
  }, []);

  const performLookup = useCallback(
    async (codeToCheck: string, sessionIdOverride?: string) => {
      const cleanCode = codeToCheck.trim();
      if (!/^\d{4}$/.test(cleanCode)) {
        setErrorMsg("Enter a 4-digit Player ID (e.g. 1042).");
        setResult(null);
        return;
      }

      const sid = sessionIdOverride ?? selectedSessionId;
      setLookingUp(true);
      setErrorMsg(null);
      setActionSuccessMsg(null);

      const query = new URLSearchParams({ playerCode: cleanCode });
      if (sid) query.set("sessionId", sid);

      const res = await adminFetch<VerifyLookupWithNote>(
        `/api/admin/verify/lookup?${query.toString()}`
      );

      setLookingUp(false);
      if (!res.ok) {
        setResult(null);
        setErrorMsg(res.message);
        return;
      }

      setResult(res.data);
    },
    [selectedSessionId]
  );

  function handleCodeChange(raw: string) {
    const digitsOnly = raw.replace(/\D/g, "").slice(0, 4);
    setPlayerCode(digitsOnly);
    setErrorMsg(null);
    setActionSuccessMsg(null);

    if (digitsOnly.length === 4) {
      void performLookup(digitsOnly);
    } else if (result) {
      setResult(null);
    }
  }

  function handleClearNext() {
    setPlayerCode("");
    setResult(null);
    setErrorMsg(null);
    setActionSuccessMsg(null);
    inputRef.current?.focus();
  }

  async function handleClaim() {
    if (!result || mutating) return;
    setMutating(true);
    setErrorMsg(null);
    setActionSuccessMsg(null);

    const res = await adminFetch<VerifyLookupWithNote>("/api/admin/verify/redeem", {
      method: "POST",
      body: JSON.stringify({
        playerId: result.player.id,
        action: "claim",
        note: boothNote.trim() || undefined,
      }),
    });

    setMutating(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      if (res.code === "ALREADY_CLAIMED") {
        void performLookup(result.player.playerCode, result.session.id);
      }
      return;
    }

    setResult(res.data);
    setActionSuccessMsg(
      `Prize marked CLAIMED for #${res.data.player.playerCode} (${res.data.player.nickname})!`
    );
  }

  async function handleUndoClaim() {
    if (!result || mutating) return;
    setMutating(true);
    setErrorMsg(null);
    setActionSuccessMsg(null);

    const res = await adminFetch<VerifyLookupWithNote>("/api/admin/verify/redeem", {
      method: "POST",
      body: JSON.stringify({
        playerId: result.player.id,
        action: "undo",
      }),
    });

    setMutating(false);
    setUndoDialogOpen(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setResult(res.data);
    setActionSuccessMsg(
      `Claim undone for #${res.data.player.playerCode}. Status restored to ${res.data.eligibilityStatus}.`
    );
  }

  async function handleSignOut() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Lucky Draw Booth Verification
              </h1>
              <p className="text-xs text-slate-500">
                Fast 4-Digit Player ID Lookup &amp; Prize Redemption
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {role ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                {role === "admin" ? "Admin" : "Booth Verifier"}
              </span>
            ) : null}

            {role === "admin" ? (
              <Link
                href="/admin"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Admin Dashboard
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void performLookup(playerCode);
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="verify-session"
                    className="mb-1.5 block text-sm font-semibold text-slate-800"
                  >
                    Session
                  </label>
                  <select
                    id="verify-session"
                    name="sessionId"
                    value={selectedSessionId}
                    disabled={loadingInit || sessions.length === 0}
                    onChange={(e) => {
                      const nextSid = e.target.value;
                      setSelectedSessionId(nextSid);
                      if (playerCode.length === 4) {
                        void performLookup(playerCode, nextSid);
                      }
                    }}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 focus:border-slate-900 focus:outline-2 focus:outline-slate-900"
                  >
                    {sessions.length === 0 ? (
                      <option value="">No sessions available</option>
                    ) : (
                      sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.joinCode}) — {s.status.toUpperCase()}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="booth-note"
                    className="mb-1.5 block text-sm font-semibold text-slate-800"
                  >
                    Booth / Station Label (Optional, sticky)
                  </label>
                  <input
                    id="booth-note"
                    name="boothNote"
                    type="text"
                    maxLength={100}
                    value={boothNote}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBoothNote(val);
                      if (typeof window !== "undefined") {
                        window.sessionStorage.setItem(NOTE_STORAGE_KEY, val);
                      }
                    }}
                    placeholder="e.g. Booth Table A"
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-2 focus:outline-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="player-code-input"
                    className="mb-1.5 block text-sm font-semibold text-slate-800"
                  >
                    4-Digit Player ID (auto-searches on 4th digit)
                  </label>
                  <input
                    ref={inputRef}
                    id="player-code-input"
                    name="playerCode"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="search"
                    autoFocus
                    value={playerCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="e.g. 1042"
                    className="min-h-16 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-5 text-center font-mono text-3xl font-black tracking-[0.35em] text-slate-900 placeholder:font-sans placeholder:text-lg placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={lookingUp || loadingInit}
                    className="inline-flex min-h-16 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-base font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:flex-initial"
                  >
                    {lookingUp ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Search className="h-5 w-5" aria-hidden="true" />
                    )}
                    Look Up
                  </button>

                  <button
                    type="button"
                    onClick={handleClearNext}
                    className="inline-flex min-h-16 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <RotateCcw className="h-5 w-5" aria-hidden="true" />
                    Clear / Next
                  </button>
                </div>
              </div>
            </form>
          </search>
        </section>

        <div aria-live="polite" className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-base font-semibold text-rose-900 shadow-xs"
            >
              {errorMsg}
            </div>
          ) : null}

          {actionSuccessMsg ? (
            <div
              role="status"
              className="rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-base font-semibold text-emerald-900 shadow-xs"
            >
              {actionSuccessMsg}
            </div>
          ) : null}

          {result ? (
            <section
              className={`overflow-hidden rounded-2xl border-2 bg-white shadow-md ${
                result.eligibilityStatus === "ELIGIBLE"
                  ? "border-emerald-500"
                  : result.eligibilityStatus === "ALREADY_CLAIMED"
                    ? "border-rose-500"
                    : result.eligibilityStatus === "SUPERSEDED"
                      ? "border-amber-500"
                      : "border-slate-300"
              }`}
            >
              <div
                className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${
                  result.eligibilityStatus === "ELIGIBLE"
                    ? "bg-emerald-600 text-white"
                    : result.eligibilityStatus === "ALREADY_CLAIMED"
                      ? "bg-rose-600 text-white"
                      : result.eligibilityStatus === "SUPERSEDED"
                        ? "bg-amber-600 text-white"
                        : "bg-slate-700 text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-black/20 px-3.5 py-1.5 font-mono text-2xl font-black tracking-wider">
                    #{result.player.playerCode}
                  </span>
                  <div>
                    <p className="text-xl font-bold leading-tight">
                      {result.player.nickname}
                    </p>
                    <p className="text-xs font-medium text-white/85">
                      {result.session.name} • Joined {formatDateTime(result.player.joinedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <EligibilityBadge status={result.eligibilityStatus} />
                  <PlayerRunStatusBadge status={result.player.runStatus} />
                  <SessionStatusBadge status={result.session.status} />
                </div>
              </div>

              <div className="space-y-6 p-6">
                {result.eligibilityStatus === "SUPERSEDED" ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                      <p className="text-base font-bold">
                        Superseded Session — Cannot Claim Prize on This ID
                      </p>
                      <p className="mt-1 text-sm">
                        An Admin provisioned a Fresh Rescue Run for this participant. Ask the student for their new rescued 4-digit Player ID.
                      </p>
                    </div>
                  </div>
                ) : null}

                {result.eligibilityStatus === "ALREADY_CLAIMED" ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-950">
                    <p className="text-base font-bold">
                      Already Claimed at {formatDateTime(result.player.redeemedAt)}
                    </p>
                    <p className="mt-1 text-sm">
                      Awarded Tier Snapshot:{" "}
                      <span className="font-semibold">
                        {result.player.redeemedTierName ?? "Recorded"}
                      </span>
                      {result.redeemedByNote ? ` • Note: ${result.redeemedByNote}` : ""}
                    </p>
                  </div>
                ) : null}

                {/* Score & Tier Cards */}
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Total Points
                    </p>
                    <p className="mt-2 text-3xl font-black text-blue-700">
                      {result.scoreBreakdown.totalPoints}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Q: {result.scoreBreakdown.questionPointsTotal} • Comp:{" "}
                      {result.scoreBreakdown.completionBonus} • Time:{" "}
                      {result.scoreBreakdown.timeBonus}
                      {result.scoreBreakdown.seededPoints > 0
                        ? ` • Rescue: ${result.scoreBreakdown.seededPoints}`
                        : ""}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Verified Prize Tier
                    </p>
                    <div className="mt-2">
                      {result.tierEvaluation.currentTier ? (
                        <>
                          <TierBadge
                            tierName={result.tierEvaluation.currentTier.tierName}
                            color={result.tierEvaluation.currentTier.badgeColor}
                          />
                          <p className="mt-2 text-xs text-slate-600">
                            {result.tierEvaluation.currentTier.description}
                          </p>
                        </>
                      ) : (
                        <p className="text-base font-bold text-slate-700">
                          No Tier Unlocked
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Solved Before Cutoff
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {result.scoreBreakdown.solvedBeforeCutoffCount}{" "}
                      <span className="text-lg font-semibold text-slate-500">
                        / {result.scoreBreakdown.totalAssignedBooths}
                      </span>
                    </p>
                    {result.player.seededSolvedCount > 0 ? (
                      <p className="mt-1 text-xs text-amber-700">
                        Includes {result.player.seededSolvedCount} rescue pre-seeded
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        Late solves excluded
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      AI-Assisted Questions
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {result.scoreBreakdown.aiAssistedCluesCount}
                      {result.tierEvaluation.topTierMaxAiClues !== null ? (
                        <span className="text-lg font-semibold text-slate-500">
                          {" "}
                          / {result.tierEvaluation.topTierMaxAiClues} Top Cap
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Waiting-room party games never penalize hints
                    </p>
                  </div>
                </div>

                {/* Booth Assignments Breakdown */}
                <div>
                  <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-slate-600">
                    Assigned Booths Breakdown
                  </h2>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {result.assignments.map((asg) => (
                      <div
                        key={asg.assignmentId}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                          asg.isExcludedByRescue
                            ? "border-slate-200 bg-slate-100 opacity-65"
                            : asg.solvedBeforeCutoff
                              ? "border-emerald-200 bg-emerald-50/70"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                              {asg.courseCode}
                            </span>
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {asg.boothTitle}
                            </p>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {asg.promptTitle}
                            {asg.isExcludedByRescue ? " (Excluded by Rescue)" : ""}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-800">
                            {asg.pointsAwarded} pts
                          </span>

                          {asg.usedAiHint ? (
                            <span
                              title="AI Hint Used on this question"
                              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900"
                            >
                              <HelpCircle className="h-3 w-3" aria-hidden="true" />
                              AI
                            </span>
                          ) : null}

                          {asg.isExcludedByRescue ? (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              Seeded
                            </span>
                          ) : asg.solvedBeforeCutoff ? (
                            <CheckCircle2
                              className="h-5 w-5 text-emerald-600"
                              aria-label="Solved before cutoff"
                            />
                          ) : asg.isSolved ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              Late
                            </span>
                          ) : (
                            <XCircle
                              className="h-5 w-5 text-slate-300"
                              aria-label="Not solved"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  {result.eligibilityStatus === "ELIGIBLE" ? (
                    <button
                      type="button"
                      onClick={handleClaim}
                      disabled={mutating}
                      className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-lg font-bold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60"
                    >
                      {mutating ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                          Recording Claim...
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-5 w-5" aria-hidden="true" />
                          Confirm &amp; Mark Claimed ({result.tierEvaluation.currentTier?.tierName})
                        </>
                      )}
                    </button>
                  ) : null}

                  {result.eligibilityStatus === "ALREADY_CLAIMED" && role === "admin" ? (
                    <button
                      type="button"
                      onClick={() => setUndoDialogOpen(true)}
                      disabled={mutating}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-5 text-sm font-bold text-rose-800 transition hover:bg-rose-100"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Admin Undo Claim
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleClearNext}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Next Student
                  </button>
                </div>
              </div>
            </section>
          ) : !errorMsg ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center text-slate-500">
              <p className="text-base font-semibold text-slate-700">
                Ready for Booth Verification
              </p>
              <p className="mt-1 text-sm">
                Ask the student for their <strong>4-digit Player ID</strong> from their phone&apos;s summary screen and type it above.
              </p>
            </div>
          ) : null}
        </div>
      </main>

      <AdminDialog
        open={undoDialogOpen}
        onClose={() => setUndoDialogOpen(false)}
        title="Undo Prize Claim?"
        description="Use this only if a booth helper accidentally marked the wrong 4-digit Player ID as claimed."
      >
        <div className="space-y-4">
          {result ? (
            <p className="text-sm text-slate-700">
              This will clear the claimed timestamp for{" "}
              <strong>
                #{result.player.playerCode} ({result.player.nickname})
              </strong>{" "}
              and write a <code className="font-mono">PRIZE_REDEEM_UNDO</code> entry to the staff audit log.
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setUndoDialogOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={handleUndoClaim}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {mutating ? "Undoing..." : "Confirm Undo Claim"}
            </button>
          </div>
        </div>
      </AdminDialog>
    </div>
  );
}
