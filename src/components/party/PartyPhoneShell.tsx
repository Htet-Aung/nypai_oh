"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Gamepad2,
  Loader2,
  MapPin,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { usePartyState } from "@/hooks/use-party-state";
import { getPartyGameDefinition } from "@/modules/party-games/registry";

export function PartyPhoneShell() {
  const {
    state,
    loading,
    errorCode,
    errorMessage,
    serverNow,
    refresh,
    submitPlan,
    submitVote,
  } = usePartyState();

  if (loading && !state) {
    return (
      <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#6b1426]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#6f615b]">
            Connecting to Departure Lounge Arena...
          </p>
        </main>
      </div>
    );
  }

  if (errorCode === "UNAUTHORIZED" || !state) {
    return (
      <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-8">
          <div className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-6 text-center shadow-sm">
            <Gamepad2 className="mx-auto h-10 w-10 text-[#6b1426]" aria-hidden="true" />
            <h1 className="font-passport-display mt-3 text-xl font-black text-[#1c1514]">
              Join the Session First
            </h1>
            <p className="mt-2 text-sm text-[#6f615b]">
              {errorMessage ??
                "Scan the room QR code or enter your session code before joining the waiting-room party game."}
            </p>
            <Link
              href="/"
              className="passport-btn-primary mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-bold"
            >
              Go to Join Page
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { session, player, waitingCount, activeGame, entries, myEntry } = state;
  const gameDef = activeGame ? getPartyGameDefinition(activeGame.gameSlug) : null;
  const PhoneView = gameDef?.PhoneView ?? null;

  return (
    <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-8 pt-4 text-[#1c1514]">
        <header className="mb-4 flex items-center justify-between gap-2">
          <Link
            href="/play/summary"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#d8cbb8] bg-[#fdfbf7] px-3 text-sm font-bold text-[#6b1426] shadow-xs hover:bg-[#f3ece0]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return Pass #{player.playerCode}
          </Link>

          <button
            type="button"
            onClick={() => void refresh()}
            aria-label="Refresh party state"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#d8cbb8] bg-[#fdfbf7] text-[#6b1426] shadow-xs hover:bg-[#f3ece0]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#d4a843]/60 bg-[#6b1426] px-4 py-3 text-[#faf6f0] shadow-xs">
          <div className="min-w-0">
            <p className="truncate text-sm font-black text-white">
              {player.nickname}
            </p>
            <p className="font-passport-mono truncate text-xs text-[#f2cf78]">
              {session.name} · #{player.playerCode}
            </p>
          </div>
          <div className="font-passport-mono inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d4a843]/50 bg-[#4a0c1b] px-3 py-1 text-xs font-bold text-[#f2cf78]">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {waitingCount} in room
          </div>
        </div>

        <div className="flex-1">
          {activeGame && PhoneView ? (
            <PhoneView
              game={activeGame}
              myEntry={myEntry}
              entries={entries}
              waitingCount={waitingCount}
              serverNow={serverNow}
              onSubmitPlan={submitPlan}
              onVote={submitVote}
            />
          ) : (
            <section className="space-y-4 rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-6 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6b1426] text-[#f2cf78]">
                <Gamepad2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-passport-display text-xl font-black text-[#1c1514]">
                  Departure Lounge Arena
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#6f615b]">
                  You are checked into the Starting Room! When the facilitator launches{" "}
                  <strong className="text-[#1c1514]">Death by AI</strong> on the room TV, your
                  controller will appear here automatically.
                </p>
              </div>

              <div className="rounded-xl border border-[#e5dac7] bg-[#f3ece0] p-3.5 text-left text-xs text-[#4a3e3a]">
                <div className="flex items-center gap-2 font-bold text-[#1c1514]">
                  <MapPin className="h-4 w-4 text-[#6b1426]" aria-hidden="true" />
                  {session.returnRoomLocation}
                </div>
                <p className="mt-1 text-[#6f615b]">
                  Party games never reduce your Discovery Quest score or AI hint allowance.
                </p>
              </div>

              <Link
                href="/play/summary"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#d8cbb8] bg-white px-4 text-sm font-bold text-[#6b1426] hover:bg-[#f3ece0]"
              >
                <Ticket className="h-4 w-4 text-[#6b1426]" aria-hidden="true" />
                View My Return Pass (#{player.playerCode})
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
