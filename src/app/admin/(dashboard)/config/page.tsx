"use client";

import { useState } from "react";
import { Award, MapPin } from "lucide-react";
import { CluesEditor } from "@/components/admin/CluesEditor";
import { TiersEditor } from "@/components/admin/TiersEditor";

export default function AdminConfigPage() {
  const [activeTab, setActiveTab] = useState<"clues" | "tiers">("clues");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quest Configuration</h1>
          <p className="text-sm text-slate-600">
            Manage SIT course clues, secret answers, AI hint guidance, and Lucky Draw reward tiers.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Configuration sections"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "clues"}
            onClick={() => setActiveTab("clues")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition ${
              activeTab === "clues"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Clues &amp; Stations
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tiers"}
            onClick={() => setActiveTab("tiers")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition ${
              activeTab === "tiers"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Reward Tiers
          </button>
        </div>
      </div>

      {activeTab === "clues" ? <CluesEditor /> : <TiersEditor />}
    </div>
  );
}
