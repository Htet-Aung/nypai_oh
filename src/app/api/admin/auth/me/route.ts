import type { NextRequest } from "next/server";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonOk } from "@/lib/utils/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin", "booth"]);
  if (!auth.ok) return auth.response;

  return jsonOk({
    role: auth.session.role,
    exp: auth.session.exp,
  });
}
