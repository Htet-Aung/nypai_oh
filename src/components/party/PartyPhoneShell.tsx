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
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-50 px-5 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-slate-700">
          Connecting to Waiting-Room Party Arena...
        </p>
      </main>
    );
  }

  if (errorCode === "UNAUTHORIZED" || !state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center bg-slate-50 px-5 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <Gamepad2 className="mx-auto h-10 w-10 text-blue-600" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-black text-slate-900">
            Join the Session First
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {errorMessage ??
              "Scan the room QR code or enter your session code before joining the waiting-room party game."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700"
          >
            Go to Join Page
          </Link>
        </div>
      </main>
    );
  }

  const { session, player, waitingCount, activeGame, entries, myEntry } = state;
  const gameDef = activeGame ? getPartyGameDefinition(activeGame.gameSlug) : null;
  const PhoneView = gameDef?.PhoneView ?? null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-slate-50 px-4 pb-8 pt-4 text-slate-900">
      {/* Top Bar */}
      <header className="mb-4 flex items-center justify-between gap-2">
        <Link
          href="/play/summary"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 shadow-xs hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return Pass #{player.playerCode}
        </Link>

        <button
          type="button"
          onClick={() => void refresh()}
          aria-label="Refresh party state"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-100"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      {/* Player & Room Strip */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-slate-900">
            {player.nickname}
          </p>
          <p className="truncate text-xs text-slate-600">
            {session.name} · #{player.playerCode}
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          {waitingCount} in room
        </div>
      </div>

      {/* Main Content */}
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
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <Gamepad2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">
                Waiting-Room Party Arena
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                You are checked into the Starting Room! When the facilitator launches{" "}
                <strong className="text-slate-900">Death by AI</strong> on the room TV, your
                controller will appear here automatically.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left text-xs text-slate-700">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-blue-600" aria-hidden="true" />
                {session.returnRoomLocation}
              </div>
              <p className="mt-1 text-slate-600">
                Party games never reduce your Discovery Quest score or AI hint allowance.
              </p>
            </div>

            <Link
              href="/play/summary"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50"
            >
              <Ticket className="h-4 w-4 text-blue-600" aria-hidden="true" />
              View My Return Pass (#{player.playerCode})
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
