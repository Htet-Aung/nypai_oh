import type { NextRequest, NextResponse } from "next/server";
import type { StaffRole } from "@/types/api";
import { jsonError } from "@/lib/utils/http";

export const STAFF_COOKIE_NAME = "dq_staff_session";
export const STAFF_SESSION_TTL_SECONDS = 43200; // 12 hours

const DEFAULT_SESSION_SECRET = "dev-only-insecure-session-secret-change-me-32chars";
const DEFAULT_ADMIN_PASSWORD = "nyp-sit-admin-dev";
const DEFAULT_BOOTH_PIN = "2027";

export interface StaffSessionPayload {
  role: StaffRole;
  exp: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || DEFAULT_SESSION_SECRET;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function computeHmacSha256(data: string): Promise<Uint8Array> {
  const key = await importHmacKey(getSessionSecret());
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(data));
  return new Uint8Array(sig);
}

export async function signStaffToken(role: StaffRole): Promise<string> {
  const payload: StaffSessionPayload = {
    role,
    exp: Date.now() + STAFF_SESSION_TTL_SECONDS * 1000,
  };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const sigBytes = await computeHmacSha256(payloadB64);
  const sigB64 = toBase64Url(sigBytes);
  return `${payloadB64}.${sigB64}`;
}

export async function verifyStaffToken(
  token: string | undefined | null
): Promise<StaffSessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const providedSig = fromBase64Url(sigB64);
  if (!providedSig || providedSig.length !== 32) return null;

  const expectedSig = await computeHmacSha256(payloadB64);
  if (!constantTimeBytesEqual(providedSig, expectedSig)) return null;

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return null;

  try {
    const parsed = JSON.parse(textDecoder.decode(payloadBytes)) as Partial<StaffSessionPayload>;
    if (
      (parsed.role === "admin" || parsed.role === "booth") &&
      typeof parsed.exp === "number" &&
      Number.isFinite(parsed.exp) &&
      parsed.exp > Date.now()
    ) {
      return { role: parsed.role, exp: parsed.exp };
    }
    return null;
  } catch {
    return null;
  }
}

export async function constantTimeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", textEncoder.encode(a)),
    crypto.subtle.digest("SHA-256", textEncoder.encode(b)),
  ]);
  return constantTimeBytesEqual(new Uint8Array(hashA), new Uint8Array(hashB));
}

export async function verifyStaffCredential(credential: string): Promise<StaffRole | null> {
  const trimmed = credential.trim();
  if (!trimmed) return null;

  const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  const boothPin = process.env.BOOTH_PIN || DEFAULT_BOOTH_PIN;

  if (
    (await constantTimeStringEqual(credential, adminPassword)) ||
    (await constantTimeStringEqual(trimmed, adminPassword))
  ) {
    return "admin";
  }

  if (
    (await constantTimeStringEqual(credential, boothPin)) ||
    (await constantTimeStringEqual(trimmed, boothPin))
  ) {
    return "booth";
  }

  return null;
}

export function isSecureRequest(request: Request | NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const firstProto = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (firstProto === "https") return true;
    if (firstProto === "http") return false;
  }
  return request.url.startsWith("https://");
}

export function buildStaffCookieOptions(secure: boolean) {
  return {
    name: STAFF_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
    secure,
  };
}

export async function getStaffSessionFromRequest(
  request: NextRequest
): Promise<StaffSessionPayload | null> {
  const token = request.cookies.get(STAFF_COOKIE_NAME)?.value;
  return verifyStaffToken(token);
}

export async function requireStaffRole(
  request: NextRequest,
  allowedRoles: StaffRole[]
): Promise<
  | { ok: true; session: StaffSessionPayload }
  | { ok: false; response: NextResponse }
> {
  const session = await getStaffSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Staff login required", 401),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: jsonError("FORBIDDEN", "Admin privileges required", 403),
    };
  }

  return { ok: true, session };
}
