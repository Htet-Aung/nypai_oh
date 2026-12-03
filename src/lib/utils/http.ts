import { NextResponse } from "next/server";
import type { ApiError, ApiSuccess } from "@/types/api";

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ ok: true, data }, init);
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  retryAfterMs?: number
): NextResponse<ApiError> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
      },
    },
    { status }
  );
}
