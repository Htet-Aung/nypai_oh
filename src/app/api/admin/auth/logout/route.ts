import type { NextRequest } from "next/server";
import {
  buildStaffCookieOptions,
  getStaffSessionFromRequest,
  isSecureRequest,
} from "@/lib/auth/staff-auth";
import { jsonOk } from "@/lib/utils/http";
import { writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await getStaffSessionFromRequest(request);
  if (session) {
    await writeAuditLog({
      actorRole: session.role,
      action: "STAFF_LOGOUT",
      details: { role: session.role },
    });
  }

  const response = jsonOk({ loggedOut: true });
  const cookieOpts = buildStaffCookieOptions(isSecureRequest(request));
  response.cookies.set(cookieOpts.name, "", {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    maxAge: 0,
    secure: cookieOpts.secure,
  });

  return response;
}
