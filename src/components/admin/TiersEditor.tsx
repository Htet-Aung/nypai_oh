"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { evaluatePlayerTier } from "@/lib/game/tier-engine";
import type { BadgeColor, RewardTierDTO } from "@/types/api";
import { TierBadge } from "@/components/admin/Badge";
import { adminFetch } from "@/components/admin/admin-fetch";

export function TiersEditor() {
  const [tiers, setTiers] = useState<RewardTierDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Simulator controls
  const [simPoints, setSimPoints] = useState(520);
  const [simSolved, setSimSolved] = useState(5);
  const [simAi, setSimAi] = useState(2);

  const fetchTiers = useCallback(async () => {
    const res = await adminFetch<RewardTierDTO[]>("/api/admin/tiers");
    if (!res.ok) {
      setErrorMsg(res.message);
      setLoading(false);
      return;
    }
    setTiers(res.data);
    setErrorMsg(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchTiers();
  }, [fetchTiers]);

  const simResult = useMemo(
    () =>
      evaluatePlayerTier({
        totalPoints: simPoints,
        solvedBeforeCutoffCount: simSolved,
        aiAssistedCluesCount: simAi,
        tiers,
      }),
    [simPoints, simSolved, simAi, tiers]
  );

  function addTier() {
    const minPriority = tiers.reduce((min, t) => Math.min(min, t.priority), 70);
    setTiers([
      ...tiers,
      {
        id: `tier_new_${Date.now()}`,
        tierName: "New Reward Tier",
        description: "Describe the prize qualification rule.",
        badgeColor: "emerald",
        priority: Math.max(10, minPriority - 10),
        minPoints: 200,
        minCluesSolved: 2,
        maxAiAssistedClues: 99,
        isActive: true,
      },
    ]);
  }

  function updateTier(index: number, patch: Partial<RewardTierDTO>) {
    setTiers((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
    setNoticeMsg(null);
  }

  function removeTier(index: number) {
    setTiers((prev) => prev.filter((_, i) => i !== index));
    setNoticeMsg(null);
  }

  async function handleSaveAll(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || tiers.length === 0) return;

    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    const res = await adminFetch<RewardTierDTO[]>("/api/admin/tiers", {
      method: "PUT",
      body: JSON.stringify({ tiers }),
    });

    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setTiers(res.data);
    setNoticeMsg("Reward tier rules saved and active immediately.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Configurable Reward Tiers</h2>
          <p className="text-sm text-slate-600">
            Rules are evaluated in descending priority order; the highest-priority rule matching points, solved count, and AI cap wins.
          </p>
        </div>

        <button
          type="button"
          onClick={addTier}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Tier Rule
        </button>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900"
        >
          {errorMsg}
        </div>
      ) : null}

      {noticeMsg ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"
        >
          {noticeMsg}
        </div>
      ) : null}

      {/* Live Tier Rule Simulator */}
      <section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-blue-950">
              <Calculator className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Live Tier Rule Simulator
            </h3>
            <p className="text-xs text-blue-900/80">
              Test your rules below before saving — uses the exact backend{" "}
              <code className="font-mono">evaluatePlayerTier()</code> engine.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold text-blue-950">
              Total Points:
              <input
                type="number"
                min={0}
                max={10000}
                value={simPoints}
                onChange={(e) => setSimPoints(Math.max(0, Number(e.target.value) || 0))}
                className="ml-2 min-h-9 w-20 rounded-lg border border-blue-300 bg-white px-2 text-center text-sm font-bold"
              />
            </label>
            <label className="text-xs font-bold text-blue-950">
              Solved Booths:
              <input
                type="number"
                min={0}
                max={20}
                value={simSolved}
                onChange={(e) => setSimSolved(Math.max(0, Number(e.target.value) || 0))}
                className="ml-2 min-h-9 w-16 rounded-lg border border-blue-300 bg-white px-2 text-center text-sm font-bold"
              />
            </label>
            <label className="text-xs font-bold text-blue-950">
              AI Hints:
              <input
                type="number"
                min={0}
                max={20}
                value={simAi}
                onChange={(e) => setSimAi(Math.max(0, Number(e.target.value) || 0))}
                className="ml-2 min-h-9 w-16 rounded-lg border border-blue-300 bg-white px-2 text-center text-sm font-bold"
              />
            </label>
            <div>
              {simResult.currentTier ? (
                <TierBadge
                  tierName={simResult.currentTier.tierName}
                  color={simResult.currentTier.badgeColor}
                />
              ) : (
                <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                  No Tier Unlocked
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading reward tiers...
        </div>
      ) : (
        <form onSubmit={handleSaveAll} className="space-y-4">
          {tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <TierBadge
                    tierName={tier.tierName || "Unnamed Tier"}
                    color={tier.badgeColor}
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={tier.isActive}
                      onChange={(e) => updateTier(idx, { isActive: e.target.checked })}
                      className="h-4 w-4 accent-slate-900"
                    />
                    Active
                  </label>
                </div>

                {tiers.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => removeTier(idx)}
                    aria-label={`Remove ${tier.tierName}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Tier Name
                  </label>
                  <input
                    required
                    value={tier.tierName}
                    onChange={(e) => updateTier(idx, { tierName: e.target.value })}
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Priority (DESC)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000}
                    value={tier.priority}
                    onChange={(e) =>
                      updateTier(idx, { priority: Number(e.target.value) || 0 })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Min Points
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    value={tier.minPoints}
                    onChange={(e) =>
                      updateTier(idx, { minPoints: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Min Booths Solved
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100}
                    value={tier.minCluesSolved}
                    onChange={(e) =>
                      updateTier(idx, {
                        minCluesSolved: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Max AI Clues
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={999}
                    value={tier.maxAiAssistedClues}
                    onChange={(e) =>
                      updateTier(idx, {
                        maxAiAssistedClues: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Description
                  </label>
                  <input
                    required
                    value={tier.description}
                    onChange={(e) => updateTier(idx, { description: e.target.value })}
                    className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Badge Color
                  </label>
                  <select
                    value={tier.badgeColor}
                    onChange={(e) =>
                      updateTier(idx, { badgeColor: e.target.value as BadgeColor })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="gold">gold</option>
                    <option value="silver">silver</option>
                    <option value="bronze">bronze</option>
                    <option value="emerald">emerald</option>
                    <option value="slate">slate</option>
                  </select>
                </div>
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Saving Rules..." : "Save Reward Tiers"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
