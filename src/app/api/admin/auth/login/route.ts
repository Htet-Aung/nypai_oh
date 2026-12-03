import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  buildStaffCookieOptions,
  isSecureRequest,
  signStaffToken,
  verifyStaffCredential,
} from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  credential: z.string().min(1, "Password or Booth PIN is required"),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const role = await verifyStaffCredential(parsed.data.credential);
  if (!role) {
    return jsonError("INVALID_CREDENTIALS", "Incorrect Admin Password or Booth PIN", 401);
  }

  const token = await signStaffToken(role);
  const response = jsonOk({ role });
  const cookieOpts = buildStaffCookieOptions(isSecureRequest(request));
  response.cookies.set(cookieOpts.name, token, {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    maxAge: cookieOpts.maxAge,
    secure: cookieOpts.secure,
  });

  await writeAuditLog({
    actorRole: role,
    action: "STAFF_LOGIN",
    details: { role },
  });

  return response;
}
