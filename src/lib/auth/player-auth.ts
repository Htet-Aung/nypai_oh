import { eq } from "drizzle-orm";
import type { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, sessions, type PlayerRow, type SessionRow } from "@/db/schema";
import { isSecureRequest } from "@/lib/auth/staff-auth";
import { jsonError } from "@/lib/utils/http";

export const PLAYER_COOKIE_NAME = "dq_player_token";
export const PLAYER_COOKIE_MAX_AGE_SECONDS = 86400; // 24 hours

function parseCookieHeaderValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

export function buildPlayerCookieOptions(secure: boolean) {
  return {
    name: PLAYER_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: PLAYER_COOKIE_MAX_AGE_SECONDS,
    secure,
  };
}

export function setPlayerAuthCookie(
  response: NextResponse,
  authToken: string,
  request: Request | NextRequest
): void {
  response.cookies.set({
    ...buildPlayerCookieOptions(isSecureRequest(request)),
    value: authToken,
  });
}

export function clearPlayerAuthCookie(
  response: NextResponse,
  request: Request | NextRequest
): void {
  response.cookies.set({
    ...buildPlayerCookieOptions(isSecureRequest(request)),
    value: "",
    maxAge: 0,
  });
}

export function getPlayerTokenFromRequest(request: Request | NextRequest): string | null {
  let cookieToken: string | undefined;

  if ("cookies" in request && typeof request.cookies?.get === "function") {
    cookieToken = request.cookies.get(PLAYER_COOKIE_NAME)?.value;
  } else {
    cookieToken =
      parseCookieHeaderValue(request.headers.get("cookie"), PLAYER_COOKIE_NAME) ?? undefined;
  }

  const trimmedCookie = cookieToken?.trim();
  if (trimmedCookie) {
    return trimmedCookie;
  }

  const headerToken = request.headers.get("x-player-token")?.trim();
  if (headerToken) {
    return headerToken;
  }

  return null;
}

export interface PlayerAuthContext {
  player: PlayerRow;
  session: SessionRow;
}

export async function requirePlayerAuth(
  request: NextRequest,
  options?: { allowSuperseded?: boolean }
): Promise<
  | ({ ok: true } & PlayerAuthContext)
  | { ok: false; response: NextResponse }
> {
  const token = getPlayerTokenFromRequest(request);
  if (!token) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Player session token required", 401),
    };
  }

  const rows = await db
    .select({
      player: players,
      session: sessions,
    })
    .from(players)
    .innerJoin(sessions, eq(players.sessionId, sessions.id))
    .where(eq(players.authToken, token))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Invalid or expired player session", 401),
    };
  }

  if (row.player.runStatus === "superseded" && !options?.allowSuperseded) {
    return {
      ok: false,
      response: jsonError(
        "PLAYER_SUPERSEDED",
        "This session has been replaced by a rescue run. Please scan your new rescue QR code or contact an admin.",
        403
      ),
    };
  }

  return {
    ok: true,
    player: row.player,
    session: row.session,
  };
}
