"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { PassportCoverBanner } from "@/components/player/PassportChrome";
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

  useEffect(() => {
    if (codeParam) {
      setJoinCode((prev) => (prev ? prev : codeParam));
      setRecJoinCode((prev) => (prev ? prev : codeParam));
    }
  }, [codeParam]);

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
    <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
        <div className="space-y-5">
          <PassportCoverBanner mrzLine="OFFICIAL OPEN HOUSE EXPLORER PASSPORT" />

          {magicStatus === "loading" ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#d4a843] bg-[#fdfbf7] p-4 text-sm font-semibold text-[#6b1426] shadow-xs">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Reconnecting your quest passport...</span>
            </div>
          ) : null}

          {magicStatus === "error" && magicError ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#e3b5bc] bg-[#fff5f6] p-4 text-sm text-[#8a1c30]">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#b02a37]" />
              <div>
                <p className="font-bold">Reconnect link could not be used</p>
                <p className="mt-0.5 text-[#7a1e2c]">{magicError}</p>
              </div>
            </div>
          ) : null}

          {resumeSummary ? (
            <section className="rounded-2xl border-2 border-[#166534] bg-[#f4fbf6] p-4 shadow-xs">
              <p className="font-passport-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#166534]">
                ACTIVE PASSPORT FOUND
              </p>
              <p className="mt-1 text-base font-bold text-[#1c1514]">
                {resumeSummary.nickname}{" "}
                <span className="font-passport-mono font-extrabold text-[#166534] tabular-nums">
                  (#{resumeSummary.playerCode})
                </span>
              </p>
              <p className="text-xs text-[#4a3e3a]">
                {resumeSummary.sessionName}
              </p>

              <div className="mt-3.5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => router.push("/play")}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#14532d] active:bg-[#0f3f22]"
                >
                  <span>
                    Resume as {resumeSummary.nickname} (#{resumeSummary.playerCode})
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleSwitchPlayer()}
                  className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#166534]/30 bg-[#fdfbf7] px-3 py-2 text-xs font-semibold text-[#4a3e3a] hover:bg-[#f3ece0]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Switch Player</span>
                </button>
              </div>
            </section>
          ) : null}

          <section className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-passport-display text-lg font-bold tracking-wide text-[#1c1514]">
                Issue Quest Passport
              </h2>
              <span className="font-passport-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8c6b32]">
                SIT &middot; 2027
              </span>
            </div>
            <p className="mt-1 text-xs text-[#6f615b]">
              Enter the 6-character session code shown on the screen or volunteer card.
            </p>

            <form onSubmit={handleJoin} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="join-code"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4a3e3a]"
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
                  className="font-passport-mono min-h-12 w-full rounded-xl border border-[#d8cbb8] bg-white px-3.5 py-2.5 text-base font-bold tracking-widest text-[#1c1514] uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:ring-2 focus:ring-[#6b1426]/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="nickname"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4a3e3a]"
                >
                  Explorer Nickname (2–24 characters)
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
                  className="min-h-12 w-full rounded-xl border border-[#d8cbb8] bg-white px-3.5 py-2.5 text-base text-[#1c1514] placeholder:text-[#9c8e84] focus:border-[#6b1426] focus:ring-2 focus:ring-[#6b1426]/20 focus:outline-none"
                />
              </div>

              {joinError ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3.5 py-3 text-sm text-[#8a1c30]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b02a37]" />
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
                className="passport-btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-bold shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{joining ? "Issuing Passport..." : "Issue Quest Passport"}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] shadow-xs">
            <button
              type="button"
              onClick={() => setRecoverOpen((prev) => !prev)}
              aria-expanded={recoverOpen}
              className="flex min-h-12 w-full items-center justify-between gap-2 px-5 py-3.5 text-left text-sm font-semibold text-[#1c1514] hover:bg-[#f3ece0]/70"
            >
              <span className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#6b1426]" />
                Lost connection? Recover my run
              </span>
              {recoverOpen ? (
                <ChevronUp className="h-4 w-4 text-[#6f615b]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#6f615b]" />
              )}
            </button>

            {recoverOpen ? (
              <form
                onSubmit={handleManualRecover}
                className="space-y-3.5 border-t border-[#e5dac7] px-5 py-4"
              >
                <p className="text-xs text-[#6f615b]">
                  Enter your session code, 4-digit Passport ID, and nickname to restore your progress.
                </p>

                <div>
                  <label
                    htmlFor="rec-join-code"
                    className="mb-1 block text-xs font-semibold text-[#4a3e3a]"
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
                    className="font-passport-mono min-h-11 w-full rounded-xl border border-[#d8cbb8] bg-white px-3 py-2 text-sm font-semibold uppercase text-[#1c1514] focus:border-[#6b1426] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rec-player-code"
                    className="mb-1 block text-xs font-semibold text-[#4a3e3a]"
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
                    className="font-passport-mono min-h-11 w-full rounded-xl border border-[#d8cbb8] bg-white px-3 py-2 text-sm font-bold tracking-widest text-[#1c1514] tabular-nums focus:border-[#6b1426] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rec-nickname"
                    className="mb-1 block text-xs font-semibold text-[#4a3e3a]"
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
                    className="min-h-11 w-full rounded-xl border border-[#d8cbb8] bg-white px-3 py-2 text-sm text-[#1c1514] focus:border-[#6b1426] focus:outline-none"
                  />
                </div>

                {recoverError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#e3b5bc] bg-[#fff5f6] px-3 py-2.5 text-xs text-[#8a1c30]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b02a37]" />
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
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4a0c1b] px-4 py-2.5 text-sm font-bold text-[#faf6f0] hover:bg-[#6b1426] disabled:bg-[#d8cbb8] disabled:text-[#6f615b]"
                >
                  <span>{recovering ? "Recovering..." : "Recover My Quest"}</span>
                </button>
              </form>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh">
          <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-8">
            <div className="text-sm font-medium text-[#6f615b]">
              Loading Discovery Quest...
            </div>
          </main>
        </div>
      }
    >
      <JoinPageContent />
    </Suspense>
  );
}
