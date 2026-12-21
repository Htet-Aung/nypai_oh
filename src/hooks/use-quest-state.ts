"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearStoredPlayerSession,
  getStoredPlayerToken,
  playerFetch,
} from "@/lib/auth/player-client";
import {
  computeProjectedDurationMs,
  getStartWarningLevel,
} from "@/lib/game/timer-engine";
import type {
  FinishRunResponseDTO,
  QuestStateDTO,
  StartRunResponseDTO,
  StartWarningLevel,
} from "@/types/api";

export interface UseQuestStateResult {
  state: QuestStateDTO | null;
  loading: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  liveServerNow: number;
  liveRemainingMs: number;
  liveProjectedDurationMs: number;
  liveStartWarningLevel: StartWarningLevel;
  actionLoading: boolean;
  refresh: () => Promise<QuestStateDTO | null>;
  startRun: () => Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }>;
  finishRun: () => Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }>;
  logout: () => Promise<void>;
}

const POLL_BASE_MS = 3000;
const POLL_JITTER_MS = 300;
const TICK_MS = 250;

function computeNextPollDelay(): number {
  const offset = (Math.random() * 2 - 1) * POLL_JITTER_MS;
  return Math.round(POLL_BASE_MS + offset);
}

// Client-only snapshot of the last quest state, so the next page can paint
// immediately during a page transition and then revalidate. Keyed by the
// player token so a different player on the same phone never sees it.
let lastSnapshot: { token: string | null; state: QuestStateDTO; clockOffsetMs: number } | null =
  null;

function readSnapshot(): typeof lastSnapshot {
  if (typeof window === "undefined" || !lastSnapshot) return null;
  return lastSnapshot.token === getStoredPlayerToken() ? lastSnapshot : null;
}

function writeSnapshot(state: QuestStateDTO | null, clockOffsetMs: number) {
  if (typeof window === "undefined") return;
  lastSnapshot = state ? { token: getStoredPlayerToken(), state, clockOffsetMs } : null;
}

export function useQuestState(): UseQuestStateResult {
  const [initialSnapshot] = useState(readSnapshot);
  const [state, setState] = useState<QuestStateDTO | null>(
    initialSnapshot?.state ?? null
  );
  const [loading, setLoading] = useState(!initialSnapshot);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const clockOffsetRef = useRef(initialSnapshot?.clockOffsetMs ?? 0);
  const stateRef = useRef<QuestStateDTO | null>(initialSnapshot?.state ?? null);
  const inFlightRef = useRef(false);
  const expiryRefreshTriggeredRef = useRef(false);

  const [liveServerNow, setLiveServerNow] = useState<number>(() => Date.now());
  const [liveRemainingMs, setLiveRemainingMs] = useState<number>(0);
  const [liveProjectedDurationMs, setLiveProjectedDurationMs] = useState<number>(0);
  const [liveStartWarningLevel, setLiveStartWarningLevel] =
    useState<StartWarningLevel>("none");

  const syncDerivedClock = useCallback((quest: QuestStateDTO | null, nowMs: number) => {
    setLiveServerNow(nowMs);
    if (!quest) return;

    const { player, session, timerMeta } = quest;

    if (player.runStatus === "paused") {
      setLiveRemainingMs(Math.max(0, player.pausedRemainingMs ?? timerMeta.remainingMs));
      setLiveProjectedDurationMs(timerMeta.projectedDurationMs);
      setLiveStartWarningLevel(timerMeta.startWarningLevel);
      return;
    }

    if (player.runStatus === "running") {
      const rem =
        player.runEndsAt !== null
          ? Math.max(0, player.runEndsAt - nowMs)
          : Math.max(0, timerMeta.remainingMs);
      setLiveRemainingMs(rem);
      setLiveProjectedDurationMs(timerMeta.projectedDurationMs);
      setLiveStartWarningLevel(timerMeta.startWarningLevel);
      return;
    }

    if (player.runStatus === "not_started") {
      const projected = computeProjectedDurationMs({
        playerDurationMinutes: session.playerDurationMinutes,
        hardPlayCutoffAt: session.hardPlayCutoffAt,
        serverNow: nowMs,
      });
      const warning = getStartWarningLevel({
        playerDurationMinutes: session.playerDurationMinutes,
        hardPlayCutoffAt: session.hardPlayCutoffAt,
        serverNow: nowMs,
      });
      setLiveProjectedDurationMs(projected);
      setLiveStartWarningLevel(warning);
      setLiveRemainingMs(projected);
      return;
    }

    // ended or superseded
    setLiveRemainingMs(0);
    setLiveProjectedDurationMs(0);
    setLiveStartWarningLevel(timerMeta.startWarningLevel);
  }, []);

  const refresh = useCallback(async (): Promise<QuestStateDTO | null> => {
    if (inFlightRef.current) {
      return stateRef.current;
    }
    inFlightRef.current = true;
    try {
      const res = await playerFetch<QuestStateDTO>("/api/state");
      if (res.ok) {
        const nextOffset = res.data.serverNow - Date.now();
        clockOffsetRef.current = nextOffset;
        stateRef.current = res.data;
        writeSnapshot(res.data, nextOffset);
        if (res.data.player.runStatus !== "running") {
          expiryRefreshTriggeredRef.current = false;
        }
        setState(res.data);
        setErrorCode(null);
        setErrorMessage(null);
        syncDerivedClock(res.data, res.data.serverNow);
        return res.data;
      }

      setErrorCode(res.error.code);
      setErrorMessage(res.error.message);
      if (res.error.code === "UNAUTHORIZED") {
        stateRef.current = null;
        writeSnapshot(null, 0);
        setState(null);
      }
      return null;
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [syncDerivedClock]);

  // Initial fetch + visibility-aware jittered polling
  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (cancelled) return;
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      timeoutId = setTimeout(async () => {
        if (cancelled) return;
        await refresh();
        scheduleNext();
      }, computeNextPollDelay());
    };

    void refresh().then(() => {
      scheduleNext();
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh().then(() => {
          scheduleNext();
        });
      } else if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refresh]);

  // 250ms local server-synced tick
  useEffect(() => {
    syncDerivedClock(stateRef.current, Date.now() + clockOffsetRef.current);
    const intervalId = setInterval(() => {
      const current = stateRef.current;
      const nowMs = Date.now() + clockOffsetRef.current;
      syncDerivedClock(current, nowMs);

      if (
        current &&
        current.player.runStatus === "running" &&
        current.player.runEndsAt !== null &&
        nowMs >= current.player.runEndsAt &&
        !expiryRefreshTriggeredRef.current
      ) {
        expiryRefreshTriggeredRef.current = true;
        void refresh();
      }
    }, TICK_MS);

    return () => clearInterval(intervalId);
  }, [refresh, syncDerivedClock]);

  const startRun = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await playerFetch<StartRunResponseDTO>("/api/sessions/start", {
        method: "POST",
      });
      if (!res.ok) {
        return {
          ok: false,
          errorCode: res.error.code,
          errorMessage: res.error.message,
        };
      }
      expiryRefreshTriggeredRef.current = false;
      await refresh();
      return { ok: true };
    } finally {
      setActionLoading(false);
    }
  }, [refresh]);

  const finishRun = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await playerFetch<FinishRunResponseDTO>("/api/sessions/finish", {
        method: "POST",
      });
      if (!res.ok) {
        return {
          ok: false,
          errorCode: res.error.code,
          errorMessage: res.error.message,
        };
      }
      await refresh();
      return { ok: true };
    } finally {
      setActionLoading(false);
    }
  }, [refresh]);

  const logout = useCallback(async () => {
    setActionLoading(true);
    try {
      await playerFetch("/api/sessions/logout", { method: "POST" });
    } finally {
      clearStoredPlayerSession();
      writeSnapshot(null, 0);
      stateRef.current = null;
      setState(null);
      setActionLoading(false);
    }
  }, []);

  return {
    state,
    loading,
    errorCode,
    errorMessage,
    liveServerNow,
    liveRemainingMs,
    liveProjectedDurationMs,
    liveStartWarningLevel,
    actionLoading,
    refresh,
    startRun,
    finishRun,
    logout,
  };
}
