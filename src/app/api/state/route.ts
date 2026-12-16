import type { NextRequest } from "next/server";
import { requirePlayerAuth } from "@/lib/auth/player-auth";
import {
  buildQuestStateDTO,
  lazyExpirePlayerIfNeeded,
} from "@/lib/game/player-state";
import { jsonOk } from "@/lib/utils/http";
import type { QuestStateDTO } from "@/types/api";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requirePlayerAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const now = Date.now();
  const currentPlayer = await lazyExpirePlayerIfNeeded(auth.player, now, true);

  const state = await buildQuestStateDTO({
    session: auth.session,
    player: currentPlayer,
    serverNow: now,
  });

  return jsonOk<QuestStateDTO>(state);
}
