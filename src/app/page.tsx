"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  KeyRound,
  LogOut,
  RefreshCw,
} from "lucide-react";
import {
  clearStoredPlayerSession,
  getStoredPlayerSummary,
  playerFetch,
  setStoredPlayerSession,
  type StoredPlayerSummary,
} from "@/lib/auth/player-client";
import type {
  JoinSessionResponseDTO,
  QuestStateDTO,
  RecoverSessionResponseDTO,
} from "@/types/api";

function JoinPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const codeParam = searchParams.get("code")?.trim().toUpperCase() ?? "";
  const recoverTokenParam = searchParams.get("recover")?.trim() ?? "";

  const [resumeSummary, setResumeSummary] = useState<StoredPlayerSummary | null>(
    null
  );
  const [joinCode, setJoinCode] = useState(codeParam);
  const [nickname, setNickname] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [recoverOpen, setRecoverOpen] = useState(false);
  const [recJoinCode, setRecJoinCode] = useState(codeParam);
  const [recPlayerCode, setRecPlayerCode] = useState("");
  const [recNickname, setRecNickname] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recoverError, setRecoverError] = useState<string | null>(null);

  const [magicStatus, setMagicStatus] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [magicError, setMagicError] = useState<string | null>(null);
  const magicAttemptedRef = useRef(false);

  // Sync ?code= param into inputs
  useEffect(() => {
    if (codeParam) {
      setJoinCode((prev) => (prev ? prev : codeParam));
      setRecJoinCode((prev) => (prev ? prev : codeParam));
    }
  }, [codeParam]);

  // Check stored session or live cookie session for Resume banner
  useEffect(() => {
    const stored = getStoredPlayerSummary();
    if (stored) {
      setResumeSummary(stored);
      return;
    }

    let cancelled = false;
    void playerFetch<QuestStateDTO>("/api/state").then((res) => {
      if (cancelled || !res.ok) return;
      setResumeSummary({
        playerId: res.data.player.id,
        playerCode: res.data.player.playerCode,
        nickname: res.data.player.nickname,
        sessionId: res.data.session.id,
        joinCode: res.data.session.joinCode,
        sessionName: res.data.session.name,
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-handle ?recover=<token> magic QR link
  useEffect(() => {
    if (!recoverTokenParam || magicAttemptedRef.current) return;
    magicAttemptedRef.current = true;
    setMagicStatus("loading");
    setMagicError(null);

    void playerFetch<RecoverSessionResponseDTO>("/api/sessions/recover", {
      method: "POST",
      body: JSON.stringify({ recoverToken: recoverTokenParam }),
    }).then((res) => {
      if (!res.ok) {
        setMagicStatus("error");
        setMagicError(res.error.message);
        return;
      }
      setStoredPlayerSession(res.data.authToken, {
        playerId: res.data.player.id,
        playerCode: res.data.player.playerCode,
        nickname: res.data.player.nickname,
        sessionId: res.data.session.id,
        joinCode: res.data.session.joinCode,
        sessionName: res.data.session.name,
      });
      if (
        res.data.player.runStatus === "ended" ||
        res.data.session.status === "ended"
      ) {
        router.replace("/play/summary");
      } else {
        router.replace("/play");
      }
    });
  }, [recoverTokenParam, router]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (joining) return;
    const cleanCode = joinCode.trim().toUpperCase();
    const cleanNick = nickname.trim();
    if (!cleanCode || cleanNick.length < 2) return;

    setJoinError(null);
    setJoining(true);
    try {
      const res = await playerFetch<JoinSessionResponseDTO>(
        "/api/sessions/join",
        {
          method: "POST",
          body: JSON.stringify({
            joinCode: cleanCode,
            nickname: cleanNick,
          }),
        }
      );

      if (!res.ok) {
        setJoinError(res.error.message);
        return;
      }

      setStoredPlayerSession(res.data.authToken, {
        playerId: res.data.player.id,
        playerCode: res.data.player.playerCode,
        nickname: res.data.player.nickname,
        sessionId: res.data.session.id,
        joinCode: res.data.session.joinCode,
        sessionName: res.data.session.name,
      });
      router.push("/play");
    } finally {
      setJoining(false);
    }
  };

  const handleManualRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recovering) return;
    setRecoverError(null);
    setRecovering(true);
    try {
      const res = await playerFetch<RecoverSessionResponseDTO>(
        "/api/sessions/recover",
        {
          method: "POST",
          body: JSON.stringify({
            joinCode: recJoinCode.trim().toUpperCase(),
            playerCode: recPlayerCode.trim(),
            nickname: recNickname.trim(),
          }),
        }
      );

      if (!res.ok) {
        setRecoverError(res.error.message);
        return;
      }

      setStoredPlayerSession(res.data.authToken, {
        playerId: res.data.player.id,
        playerCode: res.data.player.playerCode,
        nickname: res.data.player.nickname,
        sessionId: res.data.session.id,
        joinCode: res.data.session.joinCode,
        sessionName: res.data.session.name,
      });

      if (
        res.data.player.runStatus === "ended" ||
        res.data.session.status === "ended"
      ) {
        router.push("/play/summary");
      } else {
        router.push("/play");
      }
    } finally {
      setRecovering(false);
    }
  };

  const handleSwitchPlayer = async () => {
    await playerFetch("/api/sessions/logout", { method: "POST" });
    clearStoredPlayerSession();
    setResumeSummary(null);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
      <div className="space-y-5">
        {/* Brand Header */}
        <header className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Compass className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950">
            Discovery Quest
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            NYP School of Information Technology Open House 2027
          </p>
        </header>

        {/* Magic QR Recovery Status */}
        {magicStatus === "loading" ? (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm font-semibold text-indigo-900">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>Reconnecting your quest session...</span>
          </div>
        ) : null}

        {magicStatus === "error" && magicError ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Reconnect link could not be used</p>
              <p className="mt-0.5 text-rose-800">{magicError}</p>
            </div>
          </div>
        ) : null}

        {/* Resume Banner */}
        {resumeSummary ? (
          <section className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 p-4 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Active Session Found
            </p>
            <p className="mt-1 text-base font-bold text-slate-950">
              {resumeSummary.nickname}{" "}
              <span className="font-extrabold text-emerald-800 tabular-nums">
                (#{resumeSummary.playerCode})
              </span>
            </p>
            <p className="text-xs text-slate-700">{resumeSummary.sessionName}</p>

            <div className="mt-3.5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => router.push("/play")}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 active:bg-emerald-800"
              >
                <span>
                  Resume as {resumeSummary.nickname} (#{resumeSummary.playerCode})
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleSwitchPlayer()}
                className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Switch Player</span>
              </button>
            </div>
          </section>
        ) : null}

        {/* Join Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">Join a Quest</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Enter the 6-character session code shown on the screen or volunteer card.
          </p>

          <form onSubmit={handleJoin} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="join-code"
                className="mb-1.5 block text-sm font-semibold text-slate-900"
              >
                Session Join Code
              </label>
              <input
                id="join-code"
                type="text"
                required
                maxLength={12}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. SIT2027"
                autoCapitalize="characters"
                autoComplete="off"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold tracking-wider text-slate-950 uppercase placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="nickname"
                className="mb-1.5 block text-sm font-semibold text-slate-900"
              >
                Nickname (2–24 characters)
              </label>
              <input
                id="nickname"
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Alex"
                autoComplete="nickname"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
              />
            </div>

            {joinError ? (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{joinError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={
                joining ||
                joinCode.trim().length === 0 ||
                nickname.trim().length < 2
              }
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-base font-bold text-white shadow-xs transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{joining ? "Joining..." : "Join Session"}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </section>

        {/* Collapsible 3-Field Recovery Drawer */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setRecoverOpen((prev) => !prev)}
            aria-expanded={recoverOpen}
            className="flex min-h-12 w-full items-center justify-between gap-2 px-5 py-3.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              Lost connection? Recover my run
            </span>
            {recoverOpen ? (
              <ChevronUp className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            )}
          </button>

          {recoverOpen ? (
            <form
              onSubmit={handleManualRecover}
              className="space-y-3.5 border-t border-slate-200 px-5 py-4"
            >
              <p className="text-xs text-slate-600">
                Enter your session code, 4-digit Player ID, and nickname to restore your progress.
              </p>

              <div>
                <label
                  htmlFor="rec-join-code"
                  className="mb-1 block text-xs font-semibold text-slate-800"
                >
                  Session Join Code
                </label>
                <input
                  id="rec-join-code"
                  type="text"
                  required
                  value={recJoinCode}
                  onChange={(e) => setRecJoinCode(e.target.value.toUpperCase())}
                  placeholder="SIT2027"
                  autoCapitalize="characters"
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold uppercase text-slate-950 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-player-code"
                  className="mb-1 block text-xs font-semibold text-slate-800"
                >
                  4-Digit Player ID
                </label>
                <input
                  id="rec-player-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  required
                  value={recPlayerCode}
                  onChange={(e) =>
                    setRecPlayerCode(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="1042"
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold tracking-widest text-slate-950 tabular-nums focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-nickname"
                  className="mb-1 block text-xs font-semibold text-slate-800"
                >
                  Nickname
                </label>
                <input
                  id="rec-nickname"
                  type="text"
                  required
                  value={recNickname}
                  onChange={(e) => setRecNickname(e.target.value)}
                  placeholder="Alex"
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-950 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              {recoverError ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{recoverError}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={
                  recovering ||
                  !recJoinCode.trim() ||
                  recPlayerCode.length !== 4 ||
                  !recNickname.trim()
                }
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500"
              >
                <span>{recovering ? "Recovering..." : "Recover My Quest"}</span>
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-8">
          <div className="text-sm font-medium text-slate-600">
            Loading Discovery Quest...
          </div>
        </main>
      }
    >
      <JoinPageContent />
    </Suspense>
  );
}
