import type { NextRequest } from "next/server";
import { clearPlayerAuthCookie } from "@/lib/auth/player-auth";
import { jsonOk } from "@/lib/utils/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const response = jsonOk({ loggedOut: true });
  clearPlayerAuthCookie(response, request);
  return response;
}
