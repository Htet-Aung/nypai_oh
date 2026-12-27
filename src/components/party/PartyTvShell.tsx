"use client";

import { QRCodeSVG } from "qrcode.react";
import { Clock, MapPin, ShieldCheck, Users } from "lucide-react";
import { formatTimeOnly } from "@/components/admin/admin-fetch";
import { ClayIcon } from "@/components/quest/ClayIcons";
import { getPartyGameDefinition } from "@/modules/party-games/registry";
import type { PublicSessionDTO, SessionTelemetryDTO } from "@/types/api";
import type { ActivePartyGameSummaryDTO, PartyEntryDTO } from "@/types/party-game";

export interface PartyTvShellProps {
  session: PublicSessionDTO;
  telemetry?: SessionTelemetryDTO;
  activePartyGame: ActivePartyGameSummaryDTO;
  partyEntries: PartyEntryDTO[];
  serverNow: number;
  joinUrl: string;
}

export function PartyTvShell({
  session,
  telemetry,
  activePartyGame,
  partyEntries,
  serverNow,
  joinUrl,
}: PartyTvShellProps) {
  const gameDef = getPartyGameDefinition(activePartyGame.gameSlug);
  const TvView = gameDef?.TvView ?? null;
  const waitingCount = telemetry?.inWaitingRoomCount ?? partyEntries.length;
  const safeScreenActive = activePartyGame.currentRound?.results.safeScreenActive === true;

  return (
    <div className="mx-auto grid max-w-7xl items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        {safeScreenActive ? (
          <div className="clay flex min-h-[28rem] flex-col items-center justify-center p-10 text-center">
            <div className="dq-float">
              <ClayIcon name="shield" size={112} />
            </div>
            <span className="pill mt-4 text-mint">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Family-Friendly Standby
            </span>
            <h2 className="font-display mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
              Be Right Back!
            </h2>
            <p className="mt-3 max-w-xl text-xl font-semibold text-ink-soft">
              Welcome to NYP SIT Open House 2027! Hang tight while the host gets the next round ready.
            </p>
          </div>
        ) : TvView ? (
          <TvView
            sessionId={session.id}
            game={activePartyGame}
            entries={partyEntries}
            waitingCount={waitingCount}
            serverNow={serverNow}
          />
        ) : (
          <div className="clay p-8 text-center text-ink">
            <p className="font-display text-2xl font-bold">{activePartyGame.title}</p>
            <p className="mt-2 font-semibold text-ink-muted">
              Unsupported party game module: {activePartyGame.gameSlug}
            </p>
          </div>
        )}
      </div>

      <aside className="clay flex flex-col gap-4 p-5">
        <div className="clay-inset flex flex-col items-center p-4 text-center">
          <div className="rounded-xl bg-white p-2.5 shadow-md">
            <QRCodeSVG
              value={joinUrl}
              size={140}
              level="M"
              bgColor="#ffffff"
              fgColor="#0b1430"
            />
          </div>
          <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.14em] text-ink-muted">
            Room Code · /play/party
          </p>
          <p className="dq-num mt-0.5 text-4xl font-bold tracking-widest text-gold drop-shadow-[0_2px_0_rgba(120,60,0,0.6)]">
            {session.joinCode}
          </p>
        </div>

        <div className="clay-inset p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-ink-muted">
            <MapPin className="h-4 w-4 text-coral" aria-hidden="true" />
            Return Room
          </div>
          <p className="font-display mt-1 text-base font-bold text-ink">
            {session.returnRoomLocation}
          </p>
          {session.returnByAt ? (
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                <Clock className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Return By
              </span>
              <span className="dq-num text-lg font-bold text-gold">
                {formatTimeOnly(session.returnByAt)}
              </span>
            </div>
          ) : null}
        </div>

        <div className="clay-inset flex items-center justify-between px-4 py-3 text-sm">
          <span className="inline-flex items-center gap-2 font-bold text-ink-soft">
            <Users className="h-4 w-4 text-mint" aria-hidden="true" />
            Players
          </span>
          <span className="dq-num font-bold text-ink">
            {telemetry?.runningCount ?? 0} exploring · {waitingCount} in room
          </span>
        </div>
      </aside>
    </div>
  );
}
