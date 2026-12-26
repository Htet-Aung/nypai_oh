"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { formatClockTime } from "@/components/ui/format";
import type { QuestStateDTO } from "@/types/api";

const NOTICES_KEY = "dq_notices";
const MAX_NOTICES = 10;
/** A single failed refresh is common on a busy network, so wait for the next one as well. */
const OFFLINE_AFTER_MS = 4000;
const MINUTE_MS = 60_000;

export type QuestNoticeKind = "party" | "paused" | "resumed" | "time" | "offline" | "error";

export interface QuestNotice {
  id: string;
  kind: QuestNoticeKind;
  title: string;
  body: string;
  /** The card has turned over for it once. */
  wasShown: boolean;
  /** The player opened, touched or closed it. */
  isRead: boolean;
  /** Kept to read again, but no longer going on. */
  isOver: boolean;
}

/** Covers phones that block storage, for as long as the app stays open. */
let savedInMemory: { playerId: string; notices: QuestNotice[] } | null = null;

function readNotices(playerId: string): QuestNotice[] {
  if (savedInMemory?.playerId === playerId) return savedInMemory.notices;
  try {
    const raw = window.localStorage.getItem(NOTICES_KEY);
    const saved = raw ? (JSON.parse(raw) as typeof savedInMemory) : null;
    if (saved?.playerId === playerId && Array.isArray(saved.notices)) return saved.notices;
  } catch {
    // Start with an empty list.
  }
  return [];
}

function saveNotices(playerId: string, notices: QuestNotice[]) {
  savedInMemory = { playerId, notices };
  try {
    // Connection trouble and failed taps mean nothing after a reload.
    const lasting = notices.filter((n) => n.kind !== "offline" && n.kind !== "error");
    window.localStorage.setItem(NOTICES_KEY, JSON.stringify({ playerId, notices: lasting }));
  } catch {
    // Remembered in memory instead.
  }
}

/** Newest first */
function addNotice(list: QuestNotice[], notice: Pick<QuestNotice, "id" | "kind" | "title" | "body">): QuestNotice[] {
  if (list.some((n) => n.id === notice.id)) return list;
  return [{ ...notice, wasShown: false, isRead: false, isOver: false }, ...list].slice(0, MAX_NOTICES);
}

function useIsOffline(hasFailed: boolean): boolean {
  const [isOffline, setIsOffline] = useState(false);
  useEffect(() => {
    if (!hasFailed) {
      setIsOffline(false);
      return;
    }
    const timer = window.setTimeout(() => setIsOffline(true), OFFLINE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [hasFailed]);
  return isOffline;
}

/** Everything worth telling the player while they are on the map, kept so it can be read again. */
export function useQuestNotices(state: QuestStateDTO | null, remainingMs: number, errorCode: string | null) {
  const [notices, setNotices] = useState<QuestNotice[]>([]);
  const isOffline = useIsOffline(state !== null && errorCode !== null);

  const status = state?.player.runStatus;
  const playerId = status === "running" || status === "paused" ? state?.player.id : undefined;
  const isPaused = status === "paused";
  const party = state?.activePartyGameSummary ?? null;
  const partyId = party ? `party-${party.id}` : null;
  const partyTitle = party?.title ?? "";
  // The clock reads 0 for a moment when the page opens, which says nothing about the time left.
  const hasClock = remainingMs > 0;
  const minutesWarning = remainingMs >= 10 * MINUTE_MS ? null : remainingMs < 3 * MINUTE_MS ? 3 : 10;
  const returnText = state
    ? `Back by ${formatClockTime(state.session.returnByAt)}: ${state.session.returnRoomLocation}`
    : "";

  const change = useCallback(
    (update: (list: QuestNotice[]) => QuestNotice[]) => {
      if (!playerId) return;
      const before = readNotices(playerId);
      const after = update(before);
      if (after !== before) saveNotices(playerId, after);
      setNotices(after);
    },
    [playerId]
  );

  useLayoutEffect(() => {
    change((list) => {
      const isStale = (n: QuestNotice) => n.kind === "party" && !n.isOver && n.id !== partyId;
      const next = list.some(isStale)
        ? list.map((n) => (isStale(n) ? { ...n, isOver: true, title: "Party game has ended", body: "You can join the next one." } : n))
        : list;
      return partyId
        ? addNotice(next, { id: partyId, kind: "party", title: "Party game is on!", body: partyTitle })
        : next;
    });
  }, [change, partyId, partyTitle]);

  useLayoutEffect(() => {
    change((list) => {
      const isOpenPause = (n: QuestNotice) => n.kind === "paused" && !n.isOver;
      const wasPaused = list.some(isOpenPause);
      if (isPaused === wasPaused) return list;
      if (isPaused) {
        return addNotice(list, {
          id: `paused-${Date.now()}`,
          kind: "paused",
          title: "Timer paused",
          body: "You can answer again once staff resume it.",
        });
      }
      return addNotice(
        list.map((n) => (isOpenPause(n) ? { ...n, isOver: true, title: "Timer was paused", body: "It is running again now." } : n)),
        { id: `resumed-${Date.now()}`, kind: "resumed", title: "Timer is running", body: "You can answer booths again." }
      );
    });
  }, [change, isPaused]);

  useLayoutEffect(() => {
    if (isPaused || !hasClock) return;
    change((list) => {
      const id = minutesWarning ? `time-${minutesWarning}` : null;
      // One time warning at a time, and none if staff gave the player more time.
      const next = list.some((n) => n.kind === "time" && n.id !== id) ? list.filter((n) => n.kind !== "time" || n.id === id) : list;
      return id
        ? addNotice(next, {
            id,
            kind: "time",
            title: minutesWarning === 3 ? "Under 3 minutes left!" : "Under 10 minutes left",
            body: returnText,
          })
        : next;
    });
  }, [change, hasClock, isPaused, minutesWarning, returnText]);

  useLayoutEffect(() => {
    change((list) => {
      if (isOffline) {
        return addNotice(list, {
          id: "offline",
          kind: "offline",
          title: "No connection",
          body: "Trying to reconnect. Your timer is still running.",
        });
      }
      return list.some((n) => n.kind === "offline") ? list.filter((n) => n.kind !== "offline") : list;
    });
  }, [change, isOffline]);

  const showError = useCallback(
    (message: string) =>
      change((list) =>
        addNotice(list.filter((n) => n.kind !== "error"), { id: `error-${Date.now()}`, kind: "error", title: "That didn't work", body: message })
      ),
    [change]
  );
  const markShown = useCallback(
    () => change((list) => (list.every((n) => n.wasShown) ? list : list.map((n) => ({ ...n, wasShown: true })))),
    [change]
  );
  const markRead = useCallback(
    () => change((list) => (list.every((n) => n.isRead) ? list : list.map((n) => ({ ...n, wasShown: true, isRead: true })))),
    [change]
  );
  const dropErrors = useCallback(
    () => change((list) => (list.some((n) => n.kind === "error") ? list.filter((n) => n.kind !== "error") : list)),
    [change]
  );

  return { notices, showError, markShown, markRead, dropErrors };
}

export type QuestNotices = ReturnType<typeof useQuestNotices>;
