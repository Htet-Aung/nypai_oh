import { NextRequest } from "next/server";
import { and, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { partyGames, partyRounds, players, sessions } from "@/db/schema";
import {
  buildActivePartyGameForSession,
  pickDefaultSession,
  safeParseJsonObject,
  toPublicSessionDTO,
  writeAuditLog,
} from "@/app/api/admin/_lib/helpers";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import type { AdminPartyPayloadDTO } from "@/modules/party-games/phase-flow";
import { getPartyGameServerEngine } from "@/modules/party-games/server-engines";
import { partyGameConfigSchema } from "@/types/party-game";

export const dynamic = "force-dynamic";

const adminPartyActionSchema = z.object({
  sessionId: z.string().min(1),
  action: z.enum([
    "start",
    "advance",
    "spotlight",
    "next_round",
    "end",
    "moderate",
    "publish_lineup",
    "toggle_safe_screen",
    "generate_prompt",
  ]),
  gameSlug: z.string().default("death_by_ai"),
  partyGameId: z.string().optional(),
  entryId: z.string().nullable().optional(),
  hidden: z.boolean().optional(),
  published: z.boolean().optional(),
  safeScreenActive: z.boolean().optional(),
  theme: z.string().trim().max(100).optional(),
  customPrompt: z
    .string()
    .trim()
    .max(280)
    .refine((val) => val.length === 0 || val.length >= 6, {
      message: "Custom prompt must be at least 6 characters (or leave blank)",
    })
    .optional(),
  promptId: z.string().max(80).optional(),
  config: partyGameConfigSchema.partial().optional(),
});

async function buildAdminPartyPayload(
  sessionIdParam: string | null
): Promise<AdminPartyPayloadDTO> {
  const allSessions = await db
    .select()
    .from(sessions)
    .orderBy(desc(sessions.updatedAt));

  const targetSession =
    (sessionIdParam && sessionIdParam !== "latest"
      ? allSessions.find((s) => s.id === sessionIdParam)
      : null) ?? pickDefaultSession(allSessions);

  if (!targetSession) {
    return {
      serverNow: Date.now(),
      session: null,
      sessions: allSessions.map(toPublicSessionDTO),
      waitingCount: 0,
      waitingPlayers: [],
      usedPromptIds: [],
      activeGame: null,
      entries: [],
    };
  }

  const [waitingRows, partyBundle] = await Promise.all([
    db
      .select({
        id: players.id,
        playerCode: players.playerCode,
        nickname: players.nickname,
      })
      .from(players)
      .where(
        and(
          eq(players.sessionId, targetSession.id),
          eq(players.inWaitingRoom, true),
          ne(players.runStatus, "superseded")
        )
      )
      .orderBy(desc(players.lastSeenAt)),
    buildActivePartyGameForSession(targetSession.id, db, { viewer: "admin" }),
  ]);

  let usedPromptIds: string[] = [];
  if (partyBundle.activePartyGame) {
    const roundRows = await db
      .select({ promptJson: partyRounds.promptJson })
      .from(partyRounds)
      .where(eq(partyRounds.partyGameId, partyBundle.activePartyGame.id));

    const seen = new Set<string>();
    for (const row of roundRows) {
      const promptObj = safeParseJsonObject(row.promptJson);
      if (typeof promptObj.id === "string" && promptObj.id.trim().length > 0) {
        seen.add(promptObj.id);
      }
    }
    usedPromptIds = Array.from(seen);
  }

  return {
    serverNow: Date.now(),
    session: toPublicSessionDTO(targetSession),
    sessions: allSessions.map(toPublicSessionDTO),
    waitingCount: waitingRows.length,
    waitingPlayers: waitingRows,
    usedPromptIds,
    activeGame: partyBundle.activePartyGame,
    entries: partyBundle.partyEntries,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const payload = await buildAdminPartyPayload(sessionId);
  return jsonOk(payload);
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON", 400);
  }

  const parsed = adminPartyActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid party control payload",
      400
    );
  }

  const {
    sessionId,
    action,
    gameSlug,
    partyGameId,
    entryId,
    hidden,
    published,
    safeScreenActive,
    theme,
    customPrompt,
    promptId,
    config,
  } = parsed.data;

  const [sessionRow] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!sessionRow) {
    return jsonError("SESSION_NOT_FOUND", "Session not found", 404);
  }

  let generatedPrompt: unknown = null;

  try {
    if (action === "start") {
      const engine = getPartyGameServerEngine(gameSlug);
      if (!engine) {
        return jsonError("UNKNOWN_PARTY_GAME", `Unsupported party game: ${gameSlug}`, 400);
      }

      const started = await engine.startGame({
        sessionId,
        config,
        customPrompt,
        promptId,
      });

      await writeAuditLog({
        sessionId,
        actorRole: auth.session.role,
        action: "PARTY_GAME_START",
        targetId: started.gameId,
        details: {
          gameSlug,
          roundId: started.roundId,
          bonusPointsEnabled: Boolean(config?.bonusPointsEnabled),
        },
      });
    } else if (action === "generate_prompt") {
      const engine = getPartyGameServerEngine(gameSlug);
      if (!engine || !engine.generateLivePrompt) {
        return jsonError(
          "UNSUPPORTED_ACTION",
          `Live prompt generation is not supported for ${gameSlug}`,
          400
        );
      }

      const existing = await buildAdminPartyPayload(sessionId);
      const gen = await engine.generateLivePrompt({
        theme,
        usedPromptIds: existing.usedPromptIds,
      });
      generatedPrompt = gen;
      return jsonOk({
        ...existing,
        generatedPrompt,
      });
    } else {
      let targetGame: { id: string; gameSlug: string } | undefined;
      if (partyGameId) {
        const [matched] = await db
          .select({ id: partyGames.id, gameSlug: partyGames.gameSlug })
          .from(partyGames)
          .where(
            and(eq(partyGames.id, partyGameId), eq(partyGames.sessionId, sessionId))
          )
          .limit(1);
        targetGame = matched;
      } else {
        const [active] = await db
          .select({ id: partyGames.id, gameSlug: partyGames.gameSlug })
          .from(partyGames)
          .where(and(eq(partyGames.sessionId, sessionId), eq(partyGames.status, "active")))
          .orderBy(desc(partyGames.createdAt))
          .limit(1);
        targetGame = active;
      }

      if (!targetGame) {
        return jsonError("NO_ACTIVE_PARTY_GAME", "No active party game for this session", 404);
      }

      // Always resolve the server engine from the persisted DB gameSlug.
      const engine = getPartyGameServerEngine(targetGame.gameSlug);
      if (!engine) {
        return jsonError(
          "UNKNOWN_PARTY_GAME",
          `Unsupported party game: ${targetGame.gameSlug}`,
          400
        );
      }

      if (action === "advance") {
        const res = await engine.advanceRound({ partyGameId: targetGame.id });
        await writeAuditLog({
          sessionId,
          actorRole: auth.session.role,
          action: "PARTY_GAME_ADVANCE",
          targetId: targetGame.id,
          details: {
            gameSlug: targetGame.gameSlug,
            roundId: res.roundId,
            previousPhase: res.previousPhase,
            nextPhase: res.nextPhase,
            winnerEntryId: res.winnerEntryId ?? null,
            usedFallback: Boolean(res.usedFallback),
          },
        });
      } else if (action === "spotlight") {
        await engine.spotlightEntry({
          partyGameId: targetGame.id,
          entryId: entryId ?? null,
        });
      } else if (action === "moderate") {
        if (!entryId || typeof hidden !== "boolean") {
          return jsonError(
            "VALIDATION_ERROR",
            "entryId and hidden boolean are required for moderate",
            400
          );
        }
        await engine.moderateEntry({
          partyGameId: targetGame.id,
          entryId,
          hidden,
        });
        await writeAuditLog({
          sessionId,
          actorRole: auth.session.role,
          action: "PARTY_ENTRY_MODERATE",
          targetId: entryId,
          details: {
            partyGameId: targetGame.id,
            gameSlug: targetGame.gameSlug,
            hidden,
          },
        });
      } else if (action === "publish_lineup") {
        if (!engine.publishLineup) {
          return jsonError(
            "UNSUPPORTED_ACTION",
            "publish_lineup is not supported for this game",
            400
          );
        }
        await engine.publishLineup({
          partyGameId: targetGame.id,
          published: Boolean(published),
        });
      } else if (action === "toggle_safe_screen") {
        const active = Boolean(safeScreenActive);
        await engine.toggleSafeScreen({
          partyGameId: targetGame.id,
          active,
        });
        await writeAuditLog({
          sessionId,
          actorRole: auth.session.role,
          action: "PARTY_SAFE_SCREEN",
          targetId: targetGame.id,
          details: {
            gameSlug: targetGame.gameSlug,
            active,
          },
        });
      } else if (action === "next_round") {
        const next = await engine.nextRound({
          partyGameId: targetGame.id,
          customPrompt,
          promptId,
        });
        await writeAuditLog({
          sessionId,
          actorRole: auth.session.role,
          action: "PARTY_GAME_ADVANCE",
          targetId: targetGame.id,
          details: {
            gameSlug: targetGame.gameSlug,
            event: "next_round",
            roundId: next.roundId,
            roundNumber: next.roundNumber,
          },
        });
      } else if (action === "end") {
        await engine.endGame({ partyGameId: targetGame.id });
        await writeAuditLog({
          sessionId,
          actorRole: auth.session.role,
          action: "PARTY_GAME_END",
          targetId: targetGame.id,
          details: { gameSlug: targetGame.gameSlug },
        });
      }
    }
  } catch (err) {
    return jsonError(
      "PARTY_ACTION_FAILED",
      err instanceof Error ? err.message : "Failed to update party game",
      400
    );
  }

  const updated = await buildAdminPartyPayload(sessionId);
  return jsonOk(updated);
}
