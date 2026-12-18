"use client";

import type { ApiResponse } from "@/types/api";

export const PLAYER_TOKEN_STORAGE_KEY = "dq_player_token";
export const PLAYER_SUMMARY_STORAGE_KEY = "dq_player_summary";

export interface StoredPlayerSummary {
  playerId: string;
  playerCode: string;
  nickname: string;
  sessionId: string;
  joinCode: string;
  sessionName: string;
}

export function getStoredPlayerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem(PLAYER_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

export function getStoredPlayerSummary(): StoredPlayerSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAYER_SUMMARY_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.playerId === "string" &&
      typeof obj.playerCode === "string" &&
      typeof obj.nickname === "string" &&
      typeof obj.sessionId === "string" &&
      typeof obj.joinCode === "string" &&
      typeof obj.sessionName === "string"
    ) {
      return {
        playerId: obj.playerId,
        playerCode: obj.playerCode,
        nickname: obj.nickname,
        sessionId: obj.sessionId,
        joinCode: obj.joinCode,
        sessionName: obj.sessionName,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredPlayerSession(
  authToken: string,
  summary?: StoredPlayerSummary
): void {
  if (typeof window === "undefined") return;
  try {
    if (authToken.trim().length > 0) {
      window.localStorage.setItem(PLAYER_TOKEN_STORAGE_KEY, authToken.trim());
    }
    if (summary) {
      window.localStorage.setItem(
        PLAYER_SUMMARY_STORAGE_KEY,
        JSON.stringify(summary)
      );
    }
  } catch {
    // Safari private mode or storage quota exceeded; HttpOnly cookie remains active.
  }
}

export function clearStoredPlayerSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PLAYER_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(PLAYER_SUMMARY_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}

export async function playerFetch<T>(
  url: string,
  init?: RequestInit
): Promise<ApiResponse<T>> {
  const headers = new Headers(init?.headers);
  const storedToken = getStoredPlayerToken();
  if (storedToken && !headers.has("X-Player-Token")) {
    headers.set("X-Player-Token", storedToken);
  }
  if (typeof init?.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(url, {
      ...init,
      credentials: "include",
      headers,
      cache: "no-store",
    });

    const parsed = (await response.json()) as ApiResponse<T>;
    if (parsed && typeof parsed === "object" && "ok" in parsed) {
      return parsed;
    }

    return {
      ok: false,
      error: {
        code: `HTTP_${response.status}`,
        message: "Unexpected response from server. Please try again.",
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "NETWORK_ERROR",
        message: "Connection interrupted. Check your signal and try again.",
      },
    };
  }
}
