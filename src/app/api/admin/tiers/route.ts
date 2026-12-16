import { desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { rewardTiers } from "@/db/schema";
import { requireStaffRole } from "@/lib/auth/staff-auth";
import { jsonError, jsonOk } from "@/lib/utils/http";
import { toRewardTierDTO, writeAuditLog } from "@/app/api/admin/_lib/helpers";

export const dynamic = "force-dynamic";

const tierInputSchema = z.object({
  id: z.string().trim().optional(),
  tierName: z.string().trim().min(1, "Tier name is required").max(100),
  description: z.string().trim().min(1, "Tier description is required").max(300),
  badgeColor: z.enum(["gold", "silver", "bronze", "emerald", "slate"]),
  priority: z.coerce.number().int().min(0).max(10000),
  minPoints: z.coerce.number().int().min(0).max(100000).default(0),
  minCluesSolved: z.coerce.number().int().min(0).max(100).default(0),
  maxAiAssistedClues: z.coerce.number().int().min(0).max(999).default(99),
  isActive: z.boolean(),
});

const putTiersSchema = z.object({
  tiers: z.array(tierInputSchema).min(1, "At least one reward tier is required").max(20),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(rewardTiers)
    .orderBy(desc(rewardTiers.priority));

  return jsonOk(rows.map(toRewardTierDTO));
}

export async function PUT(request: NextRequest) {
  const auth = await requireStaffRole(request, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid JSON body", 400);
  }

  const parsed = putTiersSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid reward tier rules",
      400
    );
  }

  const seenIds = new Set<string>();
  const normalizedTiers = parsed.data.tiers.map((tier) => {
    let id = tier.id && tier.id.length > 0 ? tier.id : `tier_${nanoid(8)}`;
    if (seenIds.has(id)) {
      id = `tier_${nanoid(8)}`;
    }
    seenIds.add(id);
    return {
      id,
      tierName: tier.tierName,
      description: tier.description,
      badgeColor: tier.badgeColor,
      priority: tier.priority,
      minPoints: tier.minPoints,
      minCluesSolved: tier.minCluesSolved,
      maxAiAssistedClues: tier.maxAiAssistedClues,
      isActive: tier.isActive,
    };
  });

  const now = Date.now();

  await db.transaction(async (tx) => {
    await tx.delete(rewardTiers);
    for (const tier of normalizedTiers) {
      await tx.insert(rewardTiers).values(tier);
    }

    await writeAuditLog(
      {
        actorRole: auth.session.role,
        action: "TIERS_UPDATE",
        details: {
          count: normalizedTiers.length,
          activeCount: normalizedTiers.filter((t) => t.isActive).length,
        },
        createdAt: now,
      },
      tx
    );
  });

  const updated = await db
    .select()
    .from(rewardTiers)
    .orderBy(desc(rewardTiers.priority));

  return jsonOk(updated.map(toRewardTierDTO));
}
