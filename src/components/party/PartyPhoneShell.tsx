"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { RefreshCw, ShieldCheck, Ticket, Users } from "lucide-react";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { QuestLink } from "@/components/quest/QuestNav";
import { CenterState, rise } from "@/components/quest/QuestUi";
import { usePartyState } from "@/hooks/use-party-state";
import { getPartyGameDefinition } from "@/modules/party-games/registry";

export function PartyPhoneShell() {
  const { state, loading, errorCode, errorMessage, serverNow, refresh, submitPlan, submitVote } =
    usePartyState();

  if (loading && !state) {
    return <CenterState icon="flame" title="Entering the party arena…" loading />;
  }

  if (errorCode === "UNAUTHORIZED" || !state) {
    return (
      <CenterState
        icon="lock"
        title="Join the quest first"
        actions={
          <Link href="/" className="btn3d btn3d-gold w-full">
            Go to the join page
          </Link>
        }
      >
        {errorMessage ?? "Scan the room QR code or type the room code before joining the party game."}
      </CenterState>
    );
  }

  const { session, player, waitingCount, activeGame, entries, myEntry, myVotedTargetId } = state;
  const gameDef = activeGame ? getPartyGameDefinition(activeGame.gameSlug) : null;
  const PhoneView = gameDef?.PhoneView ?? null;
  const safeScreenActive = activeGame?.currentRound?.results.safeScreenActive === true;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-2.5 pb-[max(env(safe-area-inset-bottom),28px)] pt-[max(env(safe-area-inset-top),12px)]">
      <header className="glass dq-rise mb-4 flex items-center gap-2 rounded-[26px] p-2" style={rise(0)}>
        <QuestLink
          href="/play/summary"
          kind="flip"
          className="btn3d btn3d-ghost btn3d-sm shrink-0 px-3"
          aria-label={`Back to Prize Pass ${player.playerCode}`}
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          <span className="dq-num">#{player.playerCode}</span>
        </QuestLink>
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate font-display text-base font-semibold leading-tight text-ink">
            {player.nickname}
          </p>
          <p className="truncate text-[11px] font-bold text-ink-muted">{session.name}</p>
        </div>
        <span className="pill shrink-0">
          <Users className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
          <span className="dq-num">{waitingCount}</span>
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          aria-label="Refresh"
          className="btn3d btn3d-ghost btn-round shrink-0"
          style={{ "--lift": "3px" } as CSSProperties}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1">
        {safeScreenActive ? (
          <section className="clay flex flex-col items-center p-6 text-center">
            <div className="dq-float">
              <ClayIcon name="shield" size={88} />
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink">
              Quick Stage Pause
            </h1>
            <p className="mt-2 text-sm font-semibold text-ink-soft">
              The host is resetting the screen — we will be right back in a moment!
            </p>
          </section>
        ) : activeGame && PhoneView ? (
          <PhoneView
            game={activeGame}
            myEntry={myEntry}
            entries={entries}
            waitingCount={waitingCount}
            serverNow={serverNow}
            myVotedTargetId={myVotedTargetId ?? null}
            onSubmitPlan={submitPlan}
            onVote={submitVote}
          />
        ) : (
          <section className="flex flex-col items-center pt-6 text-center">
            <div className="dq-drop relative" style={rise(1)}>
              <div aria-hidden="true" className="absolute inset-0 rounded-full bg-coral/30 blur-3xl" />
              <div className="dq-float relative" style={{ "--fd": "4s", "--r": "4deg" } as CSSProperties}>
                <ClayIcon name="robot" size={128} />
              </div>
            </div>
            <h1 className="dq-rise mt-2 text-[32px] font-bold leading-tight text-ink" style={rise(2)}>
              Party arena
            </h1>
            <p
              className="dq-rise mt-2 max-w-[19rem] text-[15px] font-semibold leading-relaxed text-ink-soft"
              style={rise(3)}
            >
              When the host starts <strong className="text-coral">Death by AI</strong> or{" "}
              <strong className="text-sky">Human or AI?</strong> on the big screen, your controller
              pops up here automatically.
            </p>

            <div className="clay-inset dq-rise mt-6 flex w-full items-center gap-3 px-4 py-3" style={rise(4)}>
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-mint opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-mint" />
              </span>
              <p className="text-left text-sm font-bold text-ink">
                Waiting for the host… <span className="dq-num text-mint">{waitingCount}</span> players in{" "}
                {session.returnRoomLocation}
              </p>
            </div>

            <div className="dq-rise mt-3 flex w-full items-start gap-2 px-1 text-left" style={rise(5)}>
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-hidden="true" />
              <p className="text-xs font-semibold text-ink-muted">
                All waiting-room games are family-friendly, never lower your quest score, and never use up AI hints.
              </p>
            </div>

            <QuestLink href="/play/summary" kind="flip" className="btn3d btn3d-ghost dq-rise mt-6 w-full" style={rise(6)}>
              <Ticket className="h-5 w-5" aria-hidden="true" />
              View my Prize Pass
            </QuestLink>
          </section>
        )}
      </div>
    </main>
  );
}
