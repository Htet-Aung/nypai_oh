"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import type { AdminClueDTO } from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { adminFetch } from "@/components/admin/admin-fetch";

interface McqOptionDraft {
  id: string;
  text: string;
}

interface ClueFormDraft {
  id: string | null;
  courseCode: string;
  courseName: string;
  jaeRange: string;
  courseUrl: string;
  title: string;
  locationHint: string;
  narrativeText: string;
  imageUrl: string;
  clueType: string;
  aiHintContext: string;
  isActive: boolean;
  // text
  textPlaceholder: string;
  textHelper: string;
  textAcceptedAnswers: string;
  textMatchMode: "exact_normalized" | "contains_keyword";
  // mcq
  mcqQuestion: string;
  mcqOptions: McqOptionDraft[];
  mcqCorrectOptionId: string;
  mcqExplanation: string;
  // ai_scenario
  aiRequiresBoothCode: boolean;
  aiBoothCodePrompt: string;
  aiScenarioTitle: string;
  aiScenarioSetup: string;
  aiActionPromptLabel: string;
  aiMaxActionLength: number;
  aiAcceptedBoothCodes: string;
  aiContextForAi: string;
  aiSurvivalRubric: string;
  aiAutoPassAfterAttempts: number;
  // raw JSON fallback
  rawJsonMode: boolean;
  rawPublicJson: string;
  rawSecretJson: string;
}

function emptyDraft(): ClueFormDraft {
  return {
    id: null,
    courseCode: "BONUS",
    courseName: "",
    jaeRange: "",
    courseUrl: "",
    title: "",
    locationHint: "",
    narrativeText: "",
    imageUrl: "",
    clueType: "text",
    aiHintContext: "",
    isActive: true,
    textPlaceholder: "Enter your answer or booth keyword...",
    textHelper: "",
    textAcceptedAnswers: "",
    textMatchMode: "exact_normalized",
    mcqQuestion: "",
    mcqOptions: [
      { id: "a", text: "" },
      { id: "b", text: "" },
      { id: "c", text: "" },
      { id: "d", text: "" },
    ],
    mcqCorrectOptionId: "a",
    mcqExplanation: "",
    aiRequiresBoothCode: true,
    aiBoothCodePrompt: "Ask the booth ambassador for the Override Passcode",
    aiScenarioTitle: "",
    aiScenarioSetup: "",
    aiActionPromptLabel: "What do you do to survive? (Max 180 chars)",
    aiMaxActionLength: 180,
    aiAcceptedBoothCodes: "AI2027",
    aiContextForAi: "",
    aiSurvivalRubric: "",
    aiAutoPassAfterAttempts: 2,
    rawJsonMode: false,
    rawPublicJson: "{}",
    rawSecretJson: "{}",
  };
}

function draftFromClue(clue: AdminClueDTO): ClueFormDraft {
  const pub = clue.publicConfig ?? {};
  const sec = clue.secretConfig ?? {};
  const isBuiltIn =
    clue.clueType === "text" ||
    clue.clueType === "mcq" ||
    clue.clueType === "ai_scenario";

  const mcqOptsRaw = Array.isArray(pub.options)
    ? (pub.options as Array<{ id?: string; text?: string }>).map((o, idx) => ({
        id: String(o.id || String.fromCharCode(97 + idx)),
        text: String(o.text || ""),
      }))
    : [
        { id: "a", text: "" },
        { id: "b", text: "" },
      ];

  return {
    id: clue.id,
    courseCode: clue.courseCode,
    courseName: clue.courseName,
    jaeRange: clue.jaeRange ?? "",
    courseUrl: clue.courseUrl ?? "",
    title: clue.title,
    locationHint: clue.locationHint,
    narrativeText: clue.narrativeText,
    imageUrl: clue.imageUrl ?? "",
    clueType: clue.clueType,
    aiHintContext: clue.aiHintContext,
    isActive: clue.isActive,
    textPlaceholder: String(pub.inputPlaceholder ?? "Enter your answer..."),
    textHelper: String(pub.helperText ?? ""),
    textAcceptedAnswers: Array.isArray(sec.acceptedAnswers)
      ? (sec.acceptedAnswers as string[]).join("\n")
      : "",
    textMatchMode:
      sec.matchMode === "contains_keyword" ? "contains_keyword" : "exact_normalized",
    mcqQuestion: String(pub.question ?? ""),
    mcqOptions: mcqOptsRaw,
    mcqCorrectOptionId: String(sec.correctOptionId ?? mcqOptsRaw[0]?.id ?? "a"),
    mcqExplanation: String(sec.explanationOnSolve ?? ""),
    aiRequiresBoothCode:
      typeof pub.requiresBoothCode === "boolean" ? pub.requiresBoothCode : true,
    aiBoothCodePrompt: String(pub.boothCodePrompt ?? ""),
    aiScenarioTitle: String(pub.scenarioTitle ?? ""),
    aiScenarioSetup: String(pub.scenarioSetup ?? ""),
    aiActionPromptLabel: String(
      pub.actionPromptLabel ?? "What do you do to survive? (Max 180 chars)"
    ),
    aiMaxActionLength: Number(pub.maxActionLength ?? 180),
    aiAcceptedBoothCodes: Array.isArray(sec.acceptedBoothCodes)
      ? (sec.acceptedBoothCodes as string[]).join("\n")
      : "",
    aiContextForAi: String(sec.scenarioContextForAi ?? ""),
    aiSurvivalRubric: String(sec.survivalCriteriaRubric ?? ""),
    aiAutoPassAfterAttempts: Number(sec.autoPassAfterAttempts ?? 2),
    rawJsonMode: !isBuiltIn,
    rawPublicJson: JSON.stringify(pub, null, 2),
    rawSecretJson: JSON.stringify(sec, null, 2),
  };
}

function splitAnswerLines(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CluesEditor() {
  const [clues, setClues] = useState<AdminClueDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<ClueFormDraft>(emptyDraft);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminClueDTO | null>(null);

  const fetchClues = useCallback(async () => {
    const res = await adminFetch<AdminClueDTO[]>("/api/admin/clues");
    if (!res.ok) {
      setErrorMsg(res.message);
      setLoading(false);
      return;
    }
    setClues(res.data);
    setErrorMsg(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchClues();
  }, [fetchClues]);

  function openNewModal() {
    setDraft(emptyDraft());
    setModalError(null);
    setEditorOpen(true);
  }

  function openEditModal(clue: AdminClueDTO) {
    setDraft(draftFromClue(clue));
    setModalError(null);
    setEditorOpen(true);
  }

  function buildConfigFromDraft(d: ClueFormDraft): {
    ok: true;
    publicConfig: Record<string, unknown>;
    secretConfig: Record<string, unknown>;
  } | {
    ok: false;
    message: string;
  } {
    if (d.rawJsonMode) {
      try {
        const pub = JSON.parse(d.rawPublicJson);
        const sec = JSON.parse(d.rawSecretJson);
        if (typeof pub !== "object" || !pub || typeof sec !== "object" || !sec) {
          return { ok: false, message: "Public and Secret JSON must both be objects." };
        }
        return { ok: true, publicConfig: pub, secretConfig: sec };
      } catch {
        return { ok: false, message: "Invalid JSON syntax in config fields." };
      }
    }

    if (d.clueType === "text") {
      const answers = splitAnswerLines(d.textAcceptedAnswers);
      if (answers.length === 0) {
        return { ok: false, message: "Add at least one accepted answer." };
      }
      return {
        ok: true,
        publicConfig: {
          inputPlaceholder: d.textPlaceholder.trim() || "Enter your answer...",
          ...(d.textHelper.trim() ? { helperText: d.textHelper.trim() } : {}),
        },
        secretConfig: {
          acceptedAnswers: answers,
          matchMode: d.textMatchMode,
        },
      };
    }

    if (d.clueType === "mcq") {
      const cleanOpts = d.mcqOptions
        .map((o) => ({ id: o.id.trim(), text: o.text.trim() }))
        .filter((o) => o.id && o.text);
      if (cleanOpts.length < 2) {
        return { ok: false, message: "MCQ requires at least 2 filled options." };
      }
      if (!cleanOpts.some((o) => o.id === d.mcqCorrectOptionId)) {
        return { ok: false, message: "Select a valid correct option." };
      }
      return {
        ok: true,
        publicConfig: {
          question: d.mcqQuestion.trim(),
          options: cleanOpts,
        },
        secretConfig: {
          correctOptionId: d.mcqCorrectOptionId,
          ...(d.mcqExplanation.trim()
            ? { explanationOnSolve: d.mcqExplanation.trim() }
            : {}),
        },
      };
    }

    if (d.clueType === "ai_scenario") {
      return {
        ok: true,
        publicConfig: {
          requiresBoothCode: d.aiRequiresBoothCode,
          ...(d.aiBoothCodePrompt.trim()
            ? { boothCodePrompt: d.aiBoothCodePrompt.trim() }
            : {}),
          scenarioTitle: d.aiScenarioTitle.trim(),
          scenarioSetup: d.aiScenarioSetup.trim(),
          actionPromptLabel: d.aiActionPromptLabel.trim() || "What do you do to survive?",
          maxActionLength: Math.min(300, Math.max(40, Number(d.aiMaxActionLength) || 180)),
        },
        secretConfig: {
          acceptedBoothCodes: splitAnswerLines(d.aiAcceptedBoothCodes),
          scenarioContextForAi: d.aiContextForAi.trim(),
          survivalCriteriaRubric: d.aiSurvivalRubric.trim(),
          autoPassAfterAttempts: Math.min(
            5,
            Math.max(1, Number(d.aiAutoPassAfterAttempts) || 2)
          ),
        },
      };
    }

    return { ok: false, message: "Custom clue types require Raw JSON mode." };
  }

  async function handleSaveClue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const built = buildConfigFromDraft(draft);
    if (!built.ok) {
      setModalError(built.message);
      return;
    }

    setSaving(true);
    setModalError(null);

    const payload = {
      courseCode: draft.courseCode.trim().toUpperCase(),
      courseName: draft.courseName.trim(),
      jaeRange: draft.jaeRange.trim() || null,
      courseUrl: draft.courseUrl.trim() || null,
      title: draft.title.trim(),
      locationHint: draft.locationHint.trim(),
      narrativeText: draft.narrativeText.trim(),
      imageUrl: draft.imageUrl.trim() || null,
      clueType: draft.clueType.trim(),
      publicConfig: built.publicConfig,
      secretConfig: built.secretConfig,
      aiHintContext: draft.aiHintContext.trim(),
      isActive: draft.isActive,
    };

    const res = draft.id
      ? await adminFetch<AdminClueDTO>(`/api/admin/clues/${draft.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await adminFetch<AdminClueDTO>("/api/admin/clues", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    setSaving(false);
    if (!res.ok) {
      setModalError(res.message);
      return;
    }

    setEditorOpen(false);
    setNoticeMsg(
      draft.id
        ? `Updated station ${res.data.courseCode} — ${res.data.title}.`
        : `Created station ${res.data.courseCode} — ${res.data.title}.`
    );
    await fetchClues();
  }

  async function handleToggleActive(clue: AdminClueDTO) {
    setErrorMsg(null);
    const res = await adminFetch<AdminClueDTO>(`/api/admin/clues/${clue.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !clue.isActive }),
    });
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    await fetchClues();
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= clues.length) return;

    const current = clues[index];
    const swapWith = clues[targetIdx];
    const currentOrder = current.sortOrder === swapWith.sortOrder ? index + 1 : current.sortOrder;
    const swapOrder = current.sortOrder === swapWith.sortOrder ? targetIdx + 1 : swapWith.sortOrder;

    const [r1, r2] = await Promise.all([
      adminFetch(`/api/admin/clues/${current.id}`, {
        method: "PATCH",
        body: JSON.stringify({ sortOrder: swapOrder }),
      }),
      adminFetch(`/api/admin/clues/${swapWith.id}`, {
        method: "PATCH",
        body: JSON.stringify({ sortOrder: currentOrder }),
      }),
    ]);

    if (!r1.ok || !r2.ok) {
      setErrorMsg("Failed to reorder stations.");
      return;
    }
    await fetchClues();
  }

  async function handleDeleteClue() {
    if (!deleteTarget || saving) return;
    setSaving(true);
    const res = await adminFetch<{ deletedId: string }>(
      `/api/admin/clues/${deleteTarget.id}`,
      { method: "DELETE" }
    );
    setSaving(false);
    setDeleteTarget(null);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setNoticeMsg(`Deleted station ${deleteTarget.courseCode} — ${deleteTarget.title}.`);
    await fetchClues();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Course Stations &amp; Clues</h2>
          <p className="text-sm text-slate-600">
            Secret answers and AI Hint context stay strictly on the server and are never sent to player browsers.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Station
        </button>
      </div>

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
          {errorMsg}
        </div>
      ) : null}

      {noticeMsg ? (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {noticeMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading clues...
        </div>
      ) : (
        <div className="space-y-3">
          {clues.map((clue, idx) => (
            <div
              key={clue.id}
              className={`rounded-2xl border bg-white p-5 shadow-xs transition ${
                clue.isActive ? "border-slate-200" : "border-slate-200 bg-slate-50 opacity-75"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      {clue.courseCode}
                    </span>
                    <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-800">
                      {clue.clueType}
                    </span>
                    {!clue.isActive ? (
                      <span className="rounded-md border border-slate-300 bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        Inactive (Hidden)
                      </span>
                    ) : null}
                    <h3 className="text-base font-bold text-slate-900">{clue.title}</h3>
                  </div>

                  <p className="text-xs font-medium text-slate-600">
                    {clue.courseName}
                    {clue.jaeRange ? ` • JAE ${clue.jaeRange}` : ""} • Location:{" "}
                    <strong>{clue.locationHint}</strong>
                  </p>

                  <p className="line-clamp-2 text-sm text-slate-700">{clue.narrativeText}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    aria-label={`Move ${clue.title} up`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === clues.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    aria-label={`Move ${clue.title} down`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(clue)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {clue.isActive ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Enable
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(clue)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(clue)}
                    aria-label={`Delete ${clue.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Clue Modal */}
      <AdminDialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={draft.id ? `Edit Station: ${draft.courseCode}` : "Add New Station"}
        description="Configure public station details and server-only grading secrets."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveClue} className="space-y-5">
          {modalError ? (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
              {modalError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="clue-course-code" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Course Code
              </label>
              <input
                id="clue-course-code"
                required
                value={draft.courseCode}
                onChange={(e) => setDraft({ ...draft, courseCode: e.target.value })}
                placeholder="C43 or BONUS"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="clue-course-name" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Course / Programme Name
              </label>
              <input
                id="clue-course-name"
                required
                value={draft.courseName}
                onChange={(e) => setDraft({ ...draft, courseName: e.target.value })}
                placeholder="Diploma in Applied AI & Analytics"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="clue-title" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Station Mystery Title
              </label>
              <input
                id="clue-title"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="clue-location" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Location Hint (Public)
              </label>
              <input
                id="clue-location"
                required
                value={draft.locationHint}
                onChange={(e) => setDraft({ ...draft, locationHint: e.target.value })}
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="clue-narrative" className="mb-1 block text-xs font-bold uppercase text-slate-600">
              Narrative Prompt
            </label>
            <textarea
              id="clue-narrative"
              required
              rows={3}
              value={draft.narrativeText}
              onChange={(e) => setDraft({ ...draft, narrativeText: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="clue-jae" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                JAE Range (Optional)
              </label>
              <input
                id="clue-jae"
                value={draft.jaeRange}
                onChange={(e) => setDraft({ ...draft, jaeRange: e.target.value })}
                placeholder="7 - 10 points"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="clue-url" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Official Course URL (Optional)
              </label>
              <input
                id="clue-url"
                type="url"
                value={draft.courseUrl}
                onChange={(e) => setDraft({ ...draft, courseUrl: e.target.value })}
                placeholder="https://www.nyp.edu.sg/..."
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <label htmlFor="clue-type" className="text-xs font-bold uppercase text-slate-700">
                Module Type:
              </label>
              <select
                id="clue-type"
                value={draft.clueType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  const isBuiltIn =
                    nextType === "text" ||
                    nextType === "mcq" ||
                    nextType === "ai_scenario";
                  setDraft({
                    ...draft,
                    clueType: nextType,
                    rawJsonMode: !isBuiltIn ? true : draft.rawJsonMode,
                  });
                }}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold"
              >
                <option value="text">text (Short Answer / Keyword)</option>
                <option value="mcq">mcq (Multiple Choice)</option>
                <option value="ai_scenario">ai_scenario (C43 Death by AI)</option>
              </select>
            </div>

            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                  className="h-4 w-4 accent-slate-900"
                />
                Station Active
              </label>

              <button
                type="button"
                onClick={() => setDraft({ ...draft, rawJsonMode: !draft.rawJsonMode })}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                {draft.rawJsonMode ? "Guided Editor" : "Raw JSON"}
              </button>
            </div>
          </div>

          {/* Type-Specific Config Editor */}
          {draft.rawJsonMode ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="raw-public-json" className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Public Config JSON
                </label>
                <textarea
                  id="raw-public-json"
                  rows={7}
                  value={draft.rawPublicJson}
                  onChange={(e) => setDraft({ ...draft, rawPublicJson: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="raw-secret-json" className="mb-1 flex items-center gap-1 text-xs font-bold uppercase text-rose-700">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Secret Config JSON (Server-Only)
                </label>
                <textarea
                  id="raw-secret-json"
                  rows={7}
                  value={draft.rawSecretJson}
                  onChange={(e) => setDraft({ ...draft, rawSecretJson: e.target.value })}
                  className="w-full rounded-xl border border-rose-300 bg-rose-50/40 p-3 font-mono text-xs"
                />
              </div>
            </div>
          ) : draft.clueType === "text" ? (
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="text-placeholder" className="mb-1 block text-xs font-bold text-slate-700">
                    Input Placeholder (Public)
                  </label>
                  <input
                    id="text-placeholder"
                    value={draft.textPlaceholder}
                    onChange={(e) => setDraft({ ...draft, textPlaceholder: e.target.value })}
                    className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="text-helper" className="mb-1 block text-xs font-bold text-slate-700">
                    Helper Text (Public, Optional)
                  </label>
                  <input
                    id="text-helper"
                    value={draft.textHelper}
                    onChange={(e) => setDraft({ ...draft, textHelper: e.target.value })}
                    className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-800">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Server-Only Answer Settings
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="text-accepted" className="mb-1 block text-xs font-semibold text-slate-700">
                      Accepted Answers (one per line or comma-separated)
                    </label>
                    <textarea
                      id="text-accepted"
                      rows={3}
                      value={draft.textAcceptedAnswers}
                      onChange={(e) =>
                        setDraft({ ...draft, textAcceptedAnswers: e.target.value })
                      }
                      placeholder={"FIREWALL\nZERO TRUST"}
                      className="w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="text-match-mode" className="mb-1 block text-xs font-semibold text-slate-700">
                      Match Mode
                    </label>
                    <select
                      id="text-match-mode"
                      value={draft.textMatchMode}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          textMatchMode: e.target.value as "exact_normalized" | "contains_keyword",
                        })
                      }
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="exact_normalized">exact_normalized</option>
                      <option value="contains_keyword">contains_keyword</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ) : draft.clueType === "mcq" ? (
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <div>
                <label htmlFor="mcq-question" className="mb-1 block text-xs font-bold text-slate-700">
                  MCQ Question (Public)
                </label>
                <input
                  id="mcq-question"
                  required
                  value={draft.mcqQuestion}
                  onChange={(e) => setDraft({ ...draft, mcqQuestion: e.target.value })}
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Options (2-6)</span>
                  {draft.mcqOptions.length < 6 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const nextId = String.fromCharCode(97 + draft.mcqOptions.length);
                        setDraft({
                          ...draft,
                          mcqOptions: [...draft.mcqOptions, { id: nextId, text: "" }],
                        });
                      }}
                      className="text-xs font-bold text-indigo-700 hover:underline"
                    >
                      + Add Option
                    </button>
                  ) : null}
                </div>

                {draft.mcqOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      aria-label={`Option ${idx + 1} ID`}
                      value={opt.id}
                      onChange={(e) => {
                        const updated = [...draft.mcqOptions];
                        updated[idx] = { ...opt, id: e.target.value };
                        setDraft({ ...draft, mcqOptions: updated });
                      }}
                      className="min-h-10 w-16 rounded-lg border border-slate-300 px-2 text-center font-mono text-sm"
                    />
                    <input
                      aria-label={`Option ${idx + 1} Text`}
                      value={opt.text}
                      onChange={(e) => {
                        const updated = [...draft.mcqOptions];
                        updated[idx] = { ...opt, text: e.target.value };
                        setDraft({ ...draft, mcqOptions: updated });
                      }}
                      placeholder={`Option ${opt.id} text`}
                      className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    {draft.mcqOptions.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = draft.mcqOptions.filter((_, i) => i !== idx);
                          setDraft({ ...draft, mcqOptions: updated });
                        }}
                        aria-label="Remove option"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-800">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Server-Only Answer Settings
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mcq-correct" className="mb-1 block text-xs font-semibold text-slate-700">
                      Correct Option ID
                    </label>
                    <select
                      id="mcq-correct"
                      value={draft.mcqCorrectOptionId}
                      onChange={(e) =>
                        setDraft({ ...draft, mcqCorrectOptionId: e.target.value })
                      }
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      {draft.mcqOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.id}: {o.text.slice(0, 40)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mcq-explanation" className="mb-1 block text-xs font-semibold text-slate-700">
                      Explanation Shown On Solve (Optional)
                    </label>
                    <input
                      id="mcq-explanation"
                      value={draft.mcqExplanation}
                      onChange={(e) => setDraft({ ...draft, mcqExplanation: e.target.value })}
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ai-sc-title" className="mb-1 block text-xs font-bold text-slate-700">
                    Scenario Title (Public)
                  </label>
                  <input
                    id="ai-sc-title"
                    required
                    value={draft.aiScenarioTitle}
                    onChange={(e) => setDraft({ ...draft, aiScenarioTitle: e.target.value })}
                    className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={draft.aiRequiresBoothCode}
                      onChange={(e) =>
                        setDraft({ ...draft, aiRequiresBoothCode: e.target.checked })
                      }
                      className="h-4 w-4 accent-slate-900"
                    />
                    Require Booth Override Passcode
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="ai-sc-setup" className="mb-1 block text-xs font-bold text-slate-700">
                  Scenario Crisis Setup (Public)
                </label>
                <textarea
                  id="ai-sc-setup"
                  rows={2}
                  required
                  value={draft.aiScenarioSetup}
                  onChange={(e) => setDraft({ ...draft, aiScenarioSetup: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-800">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Server-Only AI Scenario Rubric &amp; Passcodes
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ai-booth-codes" className="mb-1 block text-xs font-semibold text-slate-700">
                      Accepted Booth Codes (one per line)
                    </label>
                    <textarea
                      id="ai-booth-codes"
                      rows={2}
                      value={draft.aiAcceptedBoothCodes}
                      onChange={(e) =>
                        setDraft({ ...draft, aiAcceptedBoothCodes: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-autopass" className="mb-1 block text-xs font-semibold text-slate-700">
                      Auto-Pass After Attempt #
                    </label>
                    <input
                      id="ai-autopass"
                      type="number"
                      min={1}
                      max={5}
                      value={draft.aiAutoPassAfterAttempts}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          aiAutoPassAfterAttempts: Number(e.target.value) || 2,
                        })
                      }
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ai-context-sc" className="mb-1 block text-xs font-semibold text-slate-700">
                    Scenario Context for Gemini
                  </label>
                  <textarea
                    id="ai-context-sc"
                    rows={2}
                    required
                    value={draft.aiContextForAi}
                    onChange={(e) => setDraft({ ...draft, aiContextForAi: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="ai-rubric-sc" className="mb-1 block text-xs font-semibold text-slate-700">
                    Survival Criteria Rubric
                  </label>
                  <textarea
                    id="ai-rubric-sc"
                    rows={2}
                    required
                    value={draft.aiSurvivalRubric}
                    onChange={(e) => setDraft({ ...draft, aiSurvivalRubric: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Server-Only AI Hint Context */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
            <label htmlFor="clue-ai-hint-ctx" className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase text-amber-900">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Private AI Hint Context (Server-Only — Never Exposed to Players)
            </label>
            <textarea
              id="clue-ai-hint-ctx"
              rows={2}
              value={draft.aiHintContext}
              onChange={(e) => setDraft({ ...draft, aiHintContext: e.target.value })}
              placeholder="Guidance for Gemini Hint Assistant (how to find the booth/OIC without revealing exact answers)..."
              className="w-full rounded-lg border border-amber-300 bg-white p-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : draft.id ? "Save Changes" : "Create Station"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Delete Warning Modal */}
      <AdminDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Clue Station?"
        description="Deleting a clue cascades and removes all player submissions tied to it."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to delete{" "}
            <strong>
              {deleteTarget?.courseCode} — {deleteTarget?.title}
            </strong>
            ? During a live Open House event, prefer clicking <strong>Hide</strong> instead of deleting.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setDeleteTarget(null)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDeleteClue()}
              className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? "Deleting..." : "Delete Station"}
            </button>
          </div>
        </div>
      </AdminDialog>
    </div>
  );
}
