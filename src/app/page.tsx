"use client";

import { Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ChevronDown, KeyRound, Loader2, LogOut, Play } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { useQuestNav } from "@/components/quest/QuestNav";
import { Notice, QuestShell, rise } from "@/components/quest/QuestUi";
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
  const nav = useQuestNav();
  const searchParams = useSearchParams();
  const joinButtonRef = useRef<HTMLButtonElement | null>(null);
  const recoverButtonRef = useRef<HTMLButtonElement | null>(null);

  const originOf = (el: HTMLElement | null) => {
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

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
        nav("/play/summary", "drop", { replace: true });
      } else {
        nav("/play", "warp", { replace: true });
      }
    });
  }, [recoverTokenParam, nav]);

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
      nav("/play", "warp", { origin: originOf(joinButtonRef.current) });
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
        nav("/play/summary", "drop");
      } else {
        nav("/play", "warp", { origin: originOf(recoverButtonRef.current) });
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-2.5 pb-10 pt-[max(env(safe-area-inset-top),20px)]">
      <section className="relative flex flex-col items-center pt-4 text-center">
        <div
          aria-hidden="true"
          className="absolute top-6 h-44 w-44 rounded-full bg-gold/25 blur-3xl"
        />
        <div className="dq-drop relative" style={rise(0)}>
          <div className="dq-float" style={{ "--r": "-3deg", "--fd": "5s" } as CSSProperties}>
            <ClayIcon name="chest" size={150} />
          </div>
        </div>
        <div className="dq-float absolute left-6 top-10" style={{ "--fd": "3.6s", "--r": "8deg" } as CSSProperties}>
          <ClayIcon name="star" size={34} />
        </div>
        <div className="dq-float absolute right-7 top-24" style={{ "--fd": "4.2s", "--r": "-10deg" } as CSSProperties}>
          <ClayIcon name="gem" size={30} />
        </div>

        <h1
          className="dq-rise mt-1 bg-[linear-gradient(180deg,#fff7d1_0%,#ffcf3f_55%,#f29a12_100%)] bg-clip-text text-[44px] font-bold leading-[1.02] text-transparent drop-shadow-[0_4px_0_rgba(120,60,0,0.55)]"
          style={rise(1)}
        >
          Discovery Quest
        </h1>
        <p className="dq-rise mt-2 max-w-[18rem] text-[15px] font-semibold text-ink-soft" style={rise(2)}>
          Explore the SIT booths, answer challenges, collect stars and win prizes.
        </p>
        <span className="pill dq-rise mt-3" style={rise(3)}>
          NYP SIT Open House 2027
        </span>
      </section>

      <div className="mt-7 space-y-5">
        {magicStatus === "loading" ? (
          <Notice tone="info" icon={Loader2} title="Reconnecting you…" role="status" />
        ) : null}

        {magicStatus === "error" && magicError ? (
          <Notice tone="danger" title="That reconnect link didn't work" role="alert">
            {magicError}
          </Notice>
        ) : null}

        {resumeSummary ? (
          <section className="clay glow-mint dq-rise p-5" style={rise(4)}>
            <div className="flex items-center gap-3">
              <div className="dq-float shrink-0" style={{ "--fd": "4s" } as CSSProperties}>
                <ClayIcon name="owl" size={62} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-mint">Welcome back</p>
                <p className="truncate font-display text-2xl font-semibold text-ink">{resumeSummary.nickname}</p>
                <p className="truncate text-xs font-bold text-ink-muted">
                  <span className="dq-num text-gold">#{resumeSummary.playerCode}</span> · {resumeSummary.sessionName}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => nav("/play", "warp", { origin: { x: e.clientX, y: e.clientY } })}
              className="btn3d btn3d-mint mt-4 w-full text-lg"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              Continue my quest
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchPlayer()}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-ink-muted transition-colors hover:text-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Not you? Switch player
            </button>
          </section>
        ) : null}

        <section className="clay dq-rise p-5" style={rise(5)}>
          <h2 className="text-2xl font-semibold text-ink">{resumeSummary ? "New player?" : "Join the quest"}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Type the room code from the big screen or a volunteer&apos;s card.
          </p>

          <form onSubmit={handleJoin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="join-code" className="mb-1.5 block px-1 text-xs font-extrabold uppercase tracking-[0.12em] text-ink-muted">
                Room code
              </label>
              <input
                id="join-code"
                type="text"
                required
                maxLength={12}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="SIT27A"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="clay-field dq-num h-16 text-center text-3xl font-bold uppercase tracking-[0.3em] placeholder:tracking-[0.3em] placeholder:text-night-500"
              />
            </div>

            <div>
              <label htmlFor="nickname" className="mb-1.5 block px-1 text-xs font-extrabold uppercase tracking-[0.12em] text-ink-muted">
                Your nickname
              </label>
              <input
                id="nickname"
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="2 to 24 letters"
                autoComplete="nickname"
                className="clay-field text-lg font-bold"
              />
            </div>

            {joinError ? (
              <Notice tone="danger" role="alert" className="dq-shake">
                {joinError}
              </Notice>
            ) : null}

            <button
              ref={joinButtonRef}
              type="submit"
              disabled={joining || joinCode.trim().length === 0 || nickname.trim().length < 2}
              className="btn3d btn3d-gold btn-shine w-full text-xl"
            >
              {joining ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-6 w-6" aria-hidden="true" />
              )}
              {joining ? "Joining…" : "Let's go!"}
            </button>
          </form>
        </section>

        <section className="clay dq-rise overflow-hidden" style={rise(6)}>
          <button
            type="button"
            onClick={() => setRecoverOpen((prev) => !prev)}
            aria-expanded={recoverOpen}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3 text-left"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-night-950/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]">
                <KeyRound className="h-5 w-5 text-gold" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-display text-base font-semibold text-ink">Lost your page?</span>
                <span className="block text-xs font-bold text-ink-muted">Get back in with your 4-digit Player ID</span>
              </span>
            </span>
            <ChevronDown
              className={`h-5 w-5 text-ink-muted transition-transform duration-300 ${recoverOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          <div
            className={`grid transition-[grid-template-rows] duration-500 ease-[var(--ease-out-expo)] ${recoverOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
          >
            <div className="min-h-0 overflow-hidden">
              <form onSubmit={handleManualRecover} className="space-y-3 border-t border-white/10 px-5 pb-5 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rec-join-code" className="mb-1 block px-1 text-xs font-extrabold text-ink-muted">
                      Room code
                    </label>
                    <input
                      id="rec-join-code"
                      type="text"
                      required
                      value={recJoinCode}
                      onChange={(e) => setRecJoinCode(e.target.value.toUpperCase())}
                      placeholder="SIT27A"
                      autoCapitalize="characters"
                      tabIndex={recoverOpen ? 0 : -1}
                      className="clay-field dq-num text-center font-bold uppercase tracking-widest"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-player-code" className="mb-1 block px-1 text-xs font-extrabold text-ink-muted">
                      4-digit Player ID
                    </label>
                    <input
                      id="rec-player-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{4}"
                      maxLength={4}
                      required
                      value={recPlayerCode}
                      onChange={(e) => setRecPlayerCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="1042"
                      tabIndex={recoverOpen ? 0 : -1}
                      className="clay-field dq-num text-center font-bold tracking-[0.25em]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rec-nickname" className="mb-1 block px-1 text-xs font-extrabold text-ink-muted">
                    Nickname
                  </label>
                  <input
                    id="rec-nickname"
                    type="text"
                    required
                    value={recNickname}
                    onChange={(e) => setRecNickname(e.target.value)}
                    placeholder="Same nickname as before"
                    tabIndex={recoverOpen ? 0 : -1}
                    className="clay-field font-bold"
                  />
                </div>

                {recoverError ? (
                  <Notice tone="danger" role="alert" className="dq-shake">
                    {recoverError}
                  </Notice>
                ) : null}

                <button
                  ref={recoverButtonRef}
                  type="submit"
                  tabIndex={recoverOpen ? 0 : -1}
                  disabled={recovering || !recJoinCode.trim() || recPlayerCode.length !== 4 || !recNickname.trim()}
                  className="btn3d w-full"
                >
                  {recovering ? "Finding you…" : "Recover my quest"}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <QuestShell>
      <Suspense
        fallback={
          <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-8">
            <Loader2 className="h-7 w-7 animate-spin text-gold" aria-hidden="true" />
          </main>
        }
      >
        <JoinPageContent />
      </Suspense>
    </QuestShell>
  );
}
