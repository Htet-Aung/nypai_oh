"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playerFetch } from "@/lib/auth/player-client";
import type { PublicPlayerDTO, PublicSessionDTO } from "@/types/api";
import type { ActivePartyGameSummaryDTO, PartyEntryDTO } from "@/types/party-game";

export interface PartyStatePayload {
  serverNow: number;
  session: PublicSessionDTO;
  player: PublicPlayerDTO;
  waitingCount: number;
  activeGame: ActivePartyGameSummaryDTO | null;
  entries: PartyEntryDTO[];
  myEntry: PartyEntryDTO | null;
  myVotedTargetId: string | null;
}

export function usePartyState() {
  const [state, setState] = useState<PartyStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inFlightRef = useRef(false);

  const fetchState = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const res = await playerFetch<PartyStatePayload>("/api/party/state");
      if (!res.ok) {
        setErrorCode(res.error.code);
        setErrorMessage(res.error.message);
        return;
      }
      setErrorCode(null);
      setErrorMessage(null);
      setClockOffsetMs(res.data.serverNow - Date.now());
      setState(res.data);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchState();
      }
    }, 2000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchState();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchState]);

  useEffect(() => {
    const tick = setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 250);
    return () => clearInterval(tick);
  }, [clockOffsetMs]);

  const submitPlan = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      const roundId = state?.activeGame?.currentRound?.id;
      if (!roundId) {
        return { ok: false, errorMessage: "No active round to submit to." };
      }
      const res = await playerFetch("/api/party/submit", {
        method: "POST",
        body: JSON.stringify({
          partyRoundId: roundId,
          action: "submit",
          payload,
        }),
      });
      if (!res.ok) {
        return { ok: false, errorMessage: res.error.message };
      }
      await fetchState();
      return { ok: true };
    },
    [state?.activeGame?.currentRound?.id, fetchState]
  );

  const submitVote = useCallback(
    async (entryId: string): Promise<{ ok: boolean; errorMessage?: string }> => {
      const roundId = state?.activeGame?.currentRound?.id;
      if (!roundId) {
        return { ok: false, errorMessage: "No active round to vote in." };
      }
      const res = await playerFetch("/api/party/submit", {
        method: "POST",
        body: JSON.stringify({
          partyRoundId: roundId,
          action: "vote",
          payload: { entryId },
        }),
      });
      if (!res.ok) {
        return { ok: false, errorMessage: res.error.message };
      }
      await fetchState();
      return { ok: true };
    },
    [state?.activeGame?.currentRound?.id, fetchState]
  );

  return {
    state,
    loading,
    errorCode,
    errorMessage,
    clockOffsetMs,
    serverNow: nowMs,
    refresh: fetchState,
    submitPlan,
    submitVote,
  };
}
