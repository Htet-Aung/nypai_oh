"use client";

import { QRCodeSVG } from "qrcode.react";
import { Clock, MapPin, Users } from "lucide-react";
import { formatTimeOnly } from "@/components/admin/admin-fetch";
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

  return (
    <div className="mx-auto grid max-w-7xl items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        {TvView ? (
          <TvView
            sessionId={session.id}
            game={activePartyGame}
            entries={partyEntries}
            waitingCount={waitingCount}
            serverNow={serverNow}
          />
        ) : (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center text-slate-200">
            <p className="text-2xl font-bold">{activePartyGame.title}</p>
            <p className="mt-2 text-slate-400">
              Unsupported party game module: {activePartyGame.gameSlug}
            </p>
          </div>
        )}
      </div>

      <aside className="flex flex-col gap-4 rounded-3xl border border-[#d4a843]/40 bg-[#2e0814]/95 p-5 shadow-xl">
        <div className="flex flex-col items-center rounded-2xl border border-[#d4a843]/30 bg-[#1e050d]/85 p-4 text-center">
          <div className="rounded-xl border-2 border-[#d4a843] bg-white p-2.5">
            <QRCodeSVG
              value={joinUrl}
              size={140}
              level="M"
              bgColor="#ffffff"
              fgColor="#2a0912"
            />
          </div>
          <p className="font-passport-mono mt-3 text-xs font-bold uppercase tracking-wider text-[#f2cf78]">
            Join Room · /play/party
          </p>
          <p className="font-passport-mono mt-0.5 text-4xl font-black tracking-widest text-[#faf6f0]">
            {session.joinCode}
          </p>
        </div>

        <div className="rounded-2xl border border-[#d4a843]/30 bg-[#1e050d]/75 p-4">
          <div className="font-passport-mono flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f2cf78]">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Return Terminal
          </div>
          <p className="mt-1 text-base font-bold text-[#faf6f0]">
            {session.returnRoomLocation}
          </p>
          {session.returnByAt ? (
            <div className="mt-3 flex items-center justify-between border-t border-[#d4a843]/25 pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d7c3]">
                <Clock className="h-3.5 w-3.5 text-[#f2cf78]" aria-hidden="true" />
                Return By
              </span>
              <span className="font-passport-mono text-lg font-black tabular-nums text-[#f2cf78]">
                {formatTimeOnly(session.returnByAt)}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#d4a843]/30 bg-[#1e050d]/75 px-4 py-3 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-[#e6d7c3]">
            <Users className="h-4 w-4 text-[#f2cf78]" aria-hidden="true" />
            Explorers
          </span>
          <span className="font-passport-mono font-bold tabular-nums text-[#faf6f0]">
            {telemetry?.runningCount ?? 0} out · {waitingCount} back
          </span>
        </div>
      </aside>
    </div>
  );
}
