"use client";

import { useState } from "react";
import { Award, ClipboardCheck, Sliders } from "lucide-react";
import {
  GradingReviewQueue,
  ScoringConfigEditor,
} from "@/components/admin/GradingReviewQueue";
import { TiersEditor } from "@/components/admin/TiersEditor";

export default function AdminGradingPage() {
  const [tab, setTab] = useState<"queue" | "scoring" | "tiers">("queue");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Grading, Scoring &amp; Reward Tiers
          </h1>
          <p className="text-sm text-slate-600">
            Review flagged AI submissions, adjust deterministic session weights, and configure Lucky Draw prize tiers.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Grading and scoring sections"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "queue"}
            onClick={() => setTab("queue")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition ${
              tab === "queue" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Flagged AI Grades
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "scoring"}
            onClick={() => setTab("scoring")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition ${
              tab === "scoring" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
            Scoring Weights
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "tiers"}
            onClick={() => setTab("tiers")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition ${
              tab === "tiers" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Reward Tiers
          </button>
        </div>
      </div>

      {tab === "queue" ? (
        <GradingReviewQueue />
      ) : tab === "scoring" ? (
        <ScoringConfigEditor />
      ) : (
        <TiersEditor />
      )}
    </div>
  );
}
