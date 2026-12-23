"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import type { AdminBoothDTO, AdminQuestionDTO } from "@/types/api";
import {
  BUILT_IN_QUESTION_TYPES,
  validateQuestionConfigsByType,
  type RubricCriterion,
} from "@/types/question";
import { AdminDialog } from "@/components/admin/AdminDialog";
import { adminFetch } from "@/components/admin/admin-fetch";

interface BoothFormDraft {
  id: string | null;
  courseCode: string;
  courseName: string;
  jaeRange: string;
  courseUrl: string;
  title: string;
  locationHint: string;
  sortOrder: number;
  isActive: boolean;
}

interface ItemEntry {
  id: string;
  text: string;
}

interface QuestionFormDraft {
  id: string | null;
  boothId: string;
  variantLabel: string;
  promptTitle: string;
  narrativeText: string;
  imageUrl: string;
  questionType: string;
  maxPoints: number;
  aiHintContext: string;
  isActive: boolean;

  otPlaceholder: string;
  otMinChars: number;
  otMaxChars: number;
  otGuidanceTip: string;
  otChecklistText: string;
  otReferenceFactsText: string;
  otRubricCriteria: RubricCriterion[];
  otGenericWarning: string;

  stPlaceholder: string;
  stHelperText: string;
  stAcceptedAnswersText: string;
  stMatchMode: "exact_normalized" | "contains_keyword";

  mcqQuestion: string;
  mcqOptions: ItemEntry[];
  mcqCorrectOptionId: string;
  mcqExplanation: string;

  dmPrompt: string;
  dmLeftItems: ItemEntry[];
  dmRightItems: ItemEntry[];
  dmCorrectPairs: Record<string, string>;
  dmAllowPartial: boolean;

  doPrompt: string;
  doItems: ItemEntry[];
  doCorrectOrder: string[];
  doAllowPartial: boolean;

  rawJsonMode: boolean;
  rawPublicJson: string;
  rawSecretJson: string;
}

function emptyBoothDraft(nextSort: number): BoothFormDraft {
  return {
    id: null,
    courseCode: "SIT",
    courseName: "",
    jaeRange: "",
    courseUrl: "",
    title: "",
    locationHint: "",
    sortOrder: nextSort,
    isActive: true,
  };
}

function boothToDraft(b: AdminBoothDTO): BoothFormDraft {
  return {
    id: b.id,
    courseCode: b.courseCode,
    courseName: b.courseName,
    jaeRange: b.jaeRange ?? "",
    courseUrl: b.courseUrl ?? "",
    title: b.title,
    locationHint: b.locationHint,
    sortOrder: b.sortOrder,
    isActive: b.isActive,
  };
}

function emptyQuestionDraft(boothId: string, variantNum: number): QuestionFormDraft {
  return {
    id: null,
    boothId,
    variantLabel: `Variant ${String.fromCharCode(64 + Math.min(26, Math.max(1, variantNum)))}`,
    promptTitle: "",
    narrativeText: "",
    imageUrl: "",
    questionType: "open_text",
    maxPoints: 100,
    aiHintContext: "",
    isActive: true,

    otPlaceholder: "Share what you discovered at this booth...",
    otMinChars: 15,
    otMaxChars: 500,
    otGuidanceTip: "Include a concrete demo, tool, or concept from the booth!",
    otChecklistText: "",
    otReferenceFactsText: "",
    otRubricCriteria: [
      {
        id: "booth_evidence",
        label: "Cites a concrete booth concept or demo",
        weight: 0.5,
        depthGuide: "Vague: a general statement or a term on its own. Clear: names a booth demo and what it does.",
      },
      {
        id: "impact_explanation",
        label: "Explains real-world impact or purpose",
        weight: 0.5,
        depthGuide: "Vague: 'it helps people'. Clear: says which problem it solves or who it helps.",
      },
    ],
    otGenericWarning: "Generic definitions without booth specifics are only Vague.",

    stPlaceholder: "Enter your answer or booth keyword...",
    stHelperText: "",
    stAcceptedAnswersText: "",
    stMatchMode: "exact_normalized",

    mcqQuestion: "",
    mcqOptions: [
      { id: "a", text: "" },
      { id: "b", text: "" },
      { id: "c", text: "" },
      { id: "d", text: "" },
    ],
    mcqCorrectOptionId: "a",
    mcqExplanation: "",

    dmPrompt: "Match each item on the left with its pair on the right:",
    dmLeftItems: [
      { id: "l1", text: "" },
      { id: "l2", text: "" },
      { id: "l3", text: "" },
    ],
    dmRightItems: [
      { id: "r1", text: "" },
      { id: "r2", text: "" },
      { id: "r3", text: "" },
    ],
    dmCorrectPairs: { l1: "r1", l2: "r2", l3: "r3" },
    dmAllowPartial: false,

    doPrompt: "Arrange these steps in order from first to last:",
    doItems: [
      { id: "s1", text: "" },
      { id: "s2", text: "" },
      { id: "s3", text: "" },
    ],
    doCorrectOrder: ["s1", "s2", "s3"],
    doAllowPartial: false,

    rawJsonMode: false,
    rawPublicJson: "{}",
    rawSecretJson: "{}",
  };
}

function questionToDraft(q: AdminQuestionDTO): QuestionFormDraft {
  const pub = q.publicConfig ?? {};
  const sec = q.secretConfig ?? {};
  const base = emptyQuestionDraft(q.boothId, 1);

  const isBuiltIn = (BUILT_IN_QUESTION_TYPES as readonly string[]).includes(
    q.questionType
  );

  const mcqOptsRaw = Array.isArray(pub.options)
    ? (pub.options as Array<{ id?: string; text?: string }>).map((o, idx) => ({
        id: String(o.id || String.fromCharCode(97 + idx)),
        text: String(o.text || ""),
      }))
    : base.mcqOptions;

  const dmLeft = Array.isArray(pub.leftItems)
    ? (pub.leftItems as Array<{ id?: string; text?: string }>).map((o, idx) => ({
        id: String(o.id || `l${idx + 1}`),
        text: String(o.text || ""),
      }))
    : base.dmLeftItems;

  const dmRight = Array.isArray(pub.rightItems)
    ? (pub.rightItems as Array<{ id?: string; text?: string }>).map((o, idx) => ({
        id: String(o.id || `r${idx + 1}`),
        text: String(o.text || ""),
      }))
    : base.dmRightItems;

  const dmPairs: Record<string, string> =
    sec.correctPairs && typeof sec.correctPairs === "object" && !Array.isArray(sec.correctPairs)
      ? Object.fromEntries(
          Object.entries(sec.correctPairs as Record<string, unknown>).map(([k, v]) => [
            k,
            String(v ?? ""),
          ])
        )
      : {};

  const doItems = Array.isArray(pub.items)
    ? (pub.items as Array<{ id?: string; text?: string }>).map((o, idx) => ({
        id: String(o.id || `s${idx + 1}`),
        text: String(o.text || ""),
      }))
    : base.doItems;

  const doOrder = Array.isArray(sec.correctOrder)
    ? (sec.correctOrder as unknown[]).map(String)
    : doItems.map((i) => i.id);

  const otCriteria: RubricCriterion[] = Array.isArray(sec.rubricCriteria)
    ? (sec.rubricCriteria as Array<Partial<RubricCriterion>>).map((c, idx) => ({
        id: String(c.id || `crit_${idx + 1}`),
        label: String(c.label || ""),
        weight: typeof c.weight === "number" ? c.weight : 0.5,
        depthGuide: String(c.depthGuide || ""),
      }))
    : base.otRubricCriteria;

  return {
    ...base,
    id: q.id,
    boothId: q.boothId,
    variantLabel: q.variantLabel,
    promptTitle: q.promptTitle,
    narrativeText: q.narrativeText,
    imageUrl: q.imageUrl ?? "",
    questionType: q.questionType,
    maxPoints: q.maxPoints,
    aiHintContext: q.aiHintContext,
    isActive: q.isActive,

    otPlaceholder: String(pub.promptPlaceholder ?? base.otPlaceholder),
    otMinChars: Number(pub.minChars ?? 15),
    otMaxChars: Number(pub.maxChars ?? 500),
    otGuidanceTip: String(pub.guidanceTip ?? ""),
    otChecklistText: Array.isArray(pub.checklist)
      ? (pub.checklist as unknown[]).map(String).join("\n")
      : "",
    otReferenceFactsText: Array.isArray(sec.boothReferenceFacts)
      ? (sec.boothReferenceFacts as unknown[]).map(String).join("\n")
      : "",
    otRubricCriteria: otCriteria,
    otGenericWarning: String(sec.genericExampleWarning ?? base.otGenericWarning),

    stPlaceholder: String(pub.inputPlaceholder ?? base.stPlaceholder),
    stHelperText: String(pub.helperText ?? ""),
    stAcceptedAnswersText: Array.isArray(sec.acceptedAnswers)
      ? (sec.acceptedAnswers as unknown[]).map(String).join("\n")
      : "",
    stMatchMode:
      sec.matchMode === "contains_keyword" ? "contains_keyword" : "exact_normalized",

    mcqQuestion: String(pub.question ?? ""),
    mcqOptions: mcqOptsRaw,
    mcqCorrectOptionId: String(sec.correctOptionId ?? mcqOptsRaw[0]?.id ?? "a"),
    mcqExplanation: String(sec.explanationOnSolve ?? ""),

    dmPrompt: String(pub.prompt ?? base.dmPrompt),
    dmLeftItems: dmLeft,
    dmRightItems: dmRight,
    dmCorrectPairs: dmPairs,
    dmAllowPartial: Boolean(sec.allowPartialCredit),

    doPrompt: String(pub.prompt ?? base.doPrompt),
    doItems,
    doCorrectOrder: doOrder,
    doAllowPartial: Boolean(sec.allowPartialCredit),

    rawJsonMode: !isBuiltIn,
    rawPublicJson: JSON.stringify(pub, null, 2),
    rawSecretJson: JSON.stringify(sec, null, 2),
  };
}

function splitLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function BoothQuestionCms() {
  const [booths, setBooths] = useState<AdminBoothDTO[]>([]);
  const [questions, setQuestions] = useState<AdminQuestionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [boothModalOpen, setBoothModalOpen] = useState(false);
  const [boothDraft, setBoothDraft] = useState<BoothFormDraft>(() => emptyBoothDraft(1));
  const [boothModalError, setBoothModalError] = useState<string | null>(null);
  const [deleteBoothTarget, setDeleteBoothTarget] = useState<AdminBoothDTO | null>(null);

  const [qModalOpen, setQModalOpen] = useState(false);
  const [qDraft, setQDraft] = useState<QuestionFormDraft>(() => emptyQuestionDraft("", 1));
  const [qModalError, setQModalError] = useState<string | null>(null);
  const [deleteQTarget, setDeleteQTarget] = useState<AdminQuestionDTO | null>(null);

  const fetchAll = useCallback(async () => {
    const [bRes, qRes] = await Promise.all([
      adminFetch<AdminBoothDTO[]>("/api/admin/booths"),
      adminFetch<AdminQuestionDTO[]>("/api/admin/questions"),
    ]);

    if (!bRes.ok) {
      setErrorMsg(bRes.message);
      setLoading(false);
      return;
    }
    if (!qRes.ok) {
      setErrorMsg(qRes.message);
      setLoading(false);
      return;
    }

    setBooths(bRes.data);
    setQuestions(qRes.data);
    setErrorMsg(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const questionsByBooth = useMemo(() => {
    const map = new Map<string, AdminQuestionDTO[]>();
    for (const q of questions) {
      const list = map.get(q.boothId);
      if (list) list.push(q);
      else map.set(q.boothId, [q]);
    }
    return map;
  }, [questions]);

  async function handleSaveBooth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setBoothModalError(null);

    const payload = {
      courseCode: boothDraft.courseCode.trim(),
      courseName: boothDraft.courseName.trim(),
      jaeRange: boothDraft.jaeRange.trim() || null,
      courseUrl: boothDraft.courseUrl.trim() || null,
      title: boothDraft.title.trim(),
      locationHint: boothDraft.locationHint.trim(),
      sortOrder: boothDraft.sortOrder,
      isActive: boothDraft.isActive,
    };

    const res = boothDraft.id
      ? await adminFetch<AdminBoothDTO>(`/api/admin/booths/${boothDraft.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await adminFetch<AdminBoothDTO>("/api/admin/booths", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    setSaving(false);
    if (!res.ok) {
      setBoothModalError(res.message);
      return;
    }

    setBoothModalOpen(false);
    setNoticeMsg(
      boothDraft.id
        ? `Updated booth ${res.data.courseCode} (${res.data.title}).`
        : `Created booth ${res.data.courseCode} (${res.data.title}).`
    );
    await fetchAll();
  }

  async function handleToggleBoothActive(booth: AdminBoothDTO) {
    setSaving(true);
    setErrorMsg(null);
    const res = await adminFetch<AdminBoothDTO>(`/api/admin/booths/${booth.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !booth.isActive }),
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    await fetchAll();
  }

  async function handleMoveBooth(idx: number, dir: -1 | 1) {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= booths.length) return;
    const current = booths[idx];
    const target = booths[swapIdx];

    setSaving(true);
    await Promise.all([
      adminFetch(`/api/admin/booths/${current.id}`, {
        method: "PATCH",
        body: JSON.stringify({ sortOrder: target.sortOrder }),
      }),
      adminFetch(`/api/admin/booths/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ sortOrder: current.sortOrder }),
      }),
    ]);
    setSaving(false);
    await fetchAll();
  }

  async function handleDeleteBooth() {
    if (!deleteBoothTarget || saving) return;
    setSaving(true);
    const res = await adminFetch<{ deletedId: string }>(
      `/api/admin/booths/${deleteBoothTarget.id}`,
      { method: "DELETE" }
    );
    setSaving(false);
    setDeleteBoothTarget(null);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setNoticeMsg(`Deleted booth "${deleteBoothTarget.title}".`);
    await fetchAll();
  }

  function buildConfigsFromDraft(
    d: QuestionFormDraft
  ):
    | { ok: true; publicConfig: Record<string, unknown>; secretConfig: Record<string, unknown> }
    | { ok: false; message: string } {
    if (d.rawJsonMode) {
      try {
        const pub = JSON.parse(d.rawPublicJson);
        const sec = JSON.parse(d.rawSecretJson);
        return validateQuestionConfigsByType(d.questionType, pub, sec);
      } catch {
        return { ok: false, message: "Raw publicConfig or secretConfig is not valid JSON" };
      }
    }

    let pub: Record<string, unknown> = {};
    let sec: Record<string, unknown> = {};

    if (d.questionType === "open_text") {
      pub = {
        promptPlaceholder: d.otPlaceholder.trim() || "Share what you discovered...",
        minChars: d.otMinChars,
        maxChars: d.otMaxChars,
        ...(d.otGuidanceTip.trim() ? { guidanceTip: d.otGuidanceTip.trim() } : {}),
        ...(d.otChecklistText.trim() ? { checklist: splitLines(d.otChecklistText) } : {}),
      };
      sec = {
        boothReferenceFacts: splitLines(d.otReferenceFactsText),
        rubricCriteria: d.otRubricCriteria.map((c) => ({
          id: c.id.trim(),
          label: c.label.trim(),
          weight: Number(c.weight),
          depthGuide: c.depthGuide.trim(),
        })),
        genericExampleWarning: d.otGenericWarning.trim(),
      };
    } else if (d.questionType === "short_text") {
      pub = {
        inputPlaceholder: d.stPlaceholder.trim() || "Enter your answer...",
        ...(d.stHelperText.trim() ? { helperText: d.stHelperText.trim() } : {}),
      };
      sec = {
        acceptedAnswers: splitLines(d.stAcceptedAnswersText),
        matchMode: d.stMatchMode,
      };
    } else if (d.questionType === "mcq") {
      pub = {
        question: d.mcqQuestion.trim(),
        options: d.mcqOptions.map((o) => ({ id: o.id.trim(), text: o.text.trim() })),
      };
      sec = {
        correctOptionId: d.mcqCorrectOptionId.trim(),
        ...(d.mcqExplanation.trim() ? { explanationOnSolve: d.mcqExplanation.trim() } : {}),
      };
    } else if (d.questionType === "drag_match") {
      pub = {
        prompt: d.dmPrompt.trim(),
        leftItems: d.dmLeftItems.map((i) => ({ id: i.id.trim(), text: i.text.trim() })),
        rightItems: d.dmRightItems.map((i) => ({ id: i.id.trim(), text: i.text.trim() })),
      };
      const cleanPairs: Record<string, string> = {};
      for (const left of d.dmLeftItems) {
        const lid = left.id.trim();
        if (lid && d.dmCorrectPairs[lid]) {
          cleanPairs[lid] = d.dmCorrectPairs[lid];
        }
      }
      sec = {
        correctPairs: cleanPairs,
        allowPartialCredit: d.dmAllowPartial,
      };
    } else if (d.questionType === "drag_order") {
      const cleanItems = d.doItems.map((i) => ({ id: i.id.trim(), text: i.text.trim() }));
      const validIds = new Set(cleanItems.map((i) => i.id));
      const cleanOrder = d.doCorrectOrder.filter((id) => validIds.has(id));
      for (const item of cleanItems) {
        if (!cleanOrder.includes(item.id)) cleanOrder.push(item.id);
      }
      pub = {
        prompt: d.doPrompt.trim(),
        items: cleanItems,
      };
      sec = {
        correctOrder: cleanOrder,
        allowPartialCredit: d.doAllowPartial,
      };
    }

    return validateQuestionConfigsByType(d.questionType, pub, sec);
  }

  async function handleSaveQuestion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const built = buildConfigsFromDraft(qDraft);
    if (!built.ok) {
      setQModalError(built.message);
      return;
    }

    setSaving(true);
    setQModalError(null);

    const payload = {
      boothId: qDraft.boothId,
      variantLabel: qDraft.variantLabel.trim(),
      promptTitle: qDraft.promptTitle.trim(),
      narrativeText: qDraft.narrativeText.trim(),
      imageUrl: qDraft.imageUrl.trim() || null,
      questionType: qDraft.questionType,
      maxPoints: qDraft.maxPoints,
      publicConfig: built.publicConfig,
      secretConfig: built.secretConfig,
      aiHintContext: qDraft.aiHintContext.trim(),
      isActive: qDraft.isActive,
    };

    const res = qDraft.id
      ? await adminFetch<AdminQuestionDTO>(`/api/admin/questions/${qDraft.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await adminFetch<AdminQuestionDTO>("/api/admin/questions", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    setSaving(false);
    if (!res.ok) {
      setQModalError(res.message);
      return;
    }

    setQModalOpen(false);
    setNoticeMsg(
      qDraft.id
        ? `Updated question "${res.data.promptTitle}" (${res.data.variantLabel}).`
        : `Added question "${res.data.promptTitle}" (${res.data.variantLabel}).`
    );
    await fetchAll();
  }

  async function handleToggleQuestionActive(q: AdminQuestionDTO) {
    setSaving(true);
    const res = await adminFetch<AdminQuestionDTO>(`/api/admin/questions/${q.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !q.isActive }),
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    await fetchAll();
  }

  async function handleDeleteQuestion() {
    if (!deleteQTarget || saving) return;
    setSaving(true);
    const res = await adminFetch<{ deletedId: string }>(
      `/api/admin/questions/${deleteQTarget.id}`,
      { method: "DELETE" }
    );
    setSaving(false);
    setDeleteQTarget(null);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setNoticeMsg(`Deleted question variant "${deleteQTarget.promptTitle}".`);
    await fetchAll();
  }

  const rubricWeightSum = qDraft.otRubricCriteria.reduce(
    (sum, c) => sum + (Number(c.weight) || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            SIT Booths, Question Pools &amp; Rubric CMS
          </h1>
          <p className="text-sm text-slate-600">
            Add multiple question variants per physical booth to prevent group copying. Players receive 1 balanced variant per active booth.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const nextSort = booths.reduce((max, b) => Math.max(max, b.sortOrder), 0) + 1;
            setBoothDraft(emptyBoothDraft(nextSort));
            setBoothModalError(null);
            setBoothModalOpen(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add SIT Booth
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

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading booths &amp; question pools...
        </div>
      ) : booths.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-600">
          No SIT booths configured yet. Click &ldquo;Add SIT Booth&rdquo; to begin.
        </div>
      ) : (
        <div className="space-y-5">
          {booths.map((booth, idx) => {
            const pool = questionsByBooth.get(booth.id) ?? [];
            return (
              <section
                key={booth.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  booth.isActive ? "border-slate-200" : "border-slate-200 bg-slate-50/70 opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {booth.courseCode}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900">{booth.title}</h2>
                      {!booth.isActive ? (
                        <span className="rounded-full border border-slate-300 bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Inactive
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        {booth.activeQuestionCount} active / {booth.questionCount} total variants
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      {booth.courseName}
                      {booth.jaeRange ? ` • JAE: ${booth.jaeRange}` : ""}
                    </p>
                    <p className="text-xs text-slate-500">Location Hint: {booth.locationHint}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0 || saving}
                      onClick={() => void handleMoveBooth(idx, -1)}
                      aria-label={`Move ${booth.courseCode} up`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === booths.length - 1 || saving}
                      onClick={() => void handleMoveBooth(idx, 1)}
                      aria-label={`Move ${booth.courseCode} down`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleToggleBoothActive(booth)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {booth.isActive ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Activate
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBoothDraft(boothToDraft(booth));
                        setBoothModalError(null);
                        setBoothModalOpen(true);
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit Booth
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteBoothTarget(booth)}
                      aria-label={`Delete booth ${booth.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQDraft(emptyQuestionDraft(booth.id, pool.length + 1));
                        setQModalError(null);
                        setQModalOpen(true);
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Variant
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {pool.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                      No question variants in this booth pool yet. Click &ldquo;Add Variant&rdquo; to create one.
                    </div>
                  ) : (
                    pool.map((q) => (
                      <div
                        key={q.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                          q.isActive
                            ? "border-slate-200 bg-slate-50/70"
                            : "border-slate-200 bg-slate-100/60 opacity-65"
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-bold text-slate-800">
                              {q.variantLabel}
                            </span>
                            <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-xs font-bold text-blue-900">
                              {q.questionType}
                            </span>
                            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">
                              {q.maxPoints} pts
                            </span>
                            {!q.isActive ? (
                              <span className="rounded-full bg-slate-300 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                Disabled
                              </span>
                            ) : null}
                            <span className="font-bold text-slate-900">{q.promptTitle}</span>
                          </div>
                          <p className="line-clamp-2 text-xs text-slate-600">{q.narrativeText}</p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleToggleQuestionActive(q)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {q.isActive ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQDraft(questionToDraft(q));
                              setQModalError(null);
                              setQModalOpen(true);
                            }}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit Variant &amp; Rubric
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteQTarget(q)}
                            aria-label={`Delete question ${q.promptTitle}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <AdminDialog
        open={boothModalOpen}
        onClose={() => setBoothModalOpen(false)}
        title={boothDraft.id ? "Edit SIT Booth" : "Add SIT Booth"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveBooth} className="space-y-4">
          {boothModalError ? (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900">
              {boothModalError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Course / Zone Code *
              </label>
              <input
                required
                maxLength={20}
                value={boothDraft.courseCode}
                onChange={(e) =>
                  setBoothDraft({ ...boothDraft, courseCode: e.target.value.toUpperCase() })
                }
                placeholder="e.g. C43"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Course / Zone Name *
              </label>
              <input
                required
                maxLength={160}
                value={boothDraft.courseName}
                onChange={(e) => setBoothDraft({ ...boothDraft, courseName: e.target.value })}
                placeholder="Diploma in Applied AI & Analytics"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Booth Display Title *
              </label>
              <input
                required
                maxLength={160}
                value={boothDraft.title}
                onChange={(e) => setBoothDraft({ ...boothDraft, title: e.target.value })}
                placeholder="Applied AI & Analytics Showcase"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                JAE ELR2B2-C Range
              </label>
              <input
                maxLength={60}
                value={boothDraft.jaeRange}
                onChange={(e) => setBoothDraft({ ...boothDraft, jaeRange: e.target.value })}
                placeholder="e.g. 7 - 10 points"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
              Location Hint *
            </label>
            <input
              required
              maxLength={240}
              value={boothDraft.locationHint}
              onChange={(e) => setBoothDraft({ ...boothDraft, locationHint: e.target.value })}
              placeholder="e.g. SIT Atrium — Applied AI & Analytics (C43) Booth"
              className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Official Course URL
              </label>
              <input
                type="url"
                maxLength={500}
                value={boothDraft.courseUrl}
                onChange={(e) => setBoothDraft({ ...boothDraft, courseUrl: e.target.value })}
                placeholder="https://www.nyp.edu.sg/..."
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Sort Order
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={boothDraft.sortOrder}
                onChange={(e) =>
                  setBoothDraft({ ...boothDraft, sortOrder: Number(e.target.value) || 0 })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={boothDraft.isActive}
              onChange={(e) => setBoothDraft({ ...boothDraft, isActive: e.target.checked })}
              className="h-4 w-4 accent-slate-900"
            />
            Booth Active (dealt to joining players)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBoothModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Booth"}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        open={qModalOpen}
        onClose={() => setQModalOpen(false)}
        title={qDraft.id ? "Edit Question Variant" : "Add Question Variant"}
        description="Configure public prompt settings, server-only grading rubric / answers, and AI hint guidance."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          {qModalError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
            >
              {qModalError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Variant Label *
              </label>
              <input
                required
                maxLength={60}
                value={qDraft.variantLabel}
                onChange={(e) => setQDraft({ ...qDraft, variantLabel: e.target.value })}
                placeholder="Variant A"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Prompt Title *
              </label>
              <input
                required
                maxLength={160}
                value={qDraft.promptTitle}
                onChange={(e) => setQDraft({ ...qDraft, promptTitle: e.target.value })}
                placeholder="e.g. AI Demo Field Report"
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Max Points
              </label>
              <input
                type="number"
                required
                min={1}
                max={1000}
                value={qDraft.maxPoints}
                onChange={(e) =>
                  setQDraft({ ...qDraft, maxPoints: Number(e.target.value) || 100 })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Booth *
              </label>
              <select
                value={qDraft.boothId}
                onChange={(e) => setQDraft({ ...qDraft, boothId: e.target.value })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {booths.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.courseCode} — {b.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Question Type *
              </label>
              <select
                value={qDraft.questionType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  const isBuiltIn = (BUILT_IN_QUESTION_TYPES as readonly string[]).includes(
                    nextType
                  );
                  setQDraft({
                    ...qDraft,
                    questionType: nextType,
                    rawJsonMode: !isBuiltIn ? true : qDraft.rawJsonMode,
                  });
                }}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
              >
                <option value="open_text">open_text (LLM Rubric)</option>
                <option value="short_text">short_text (Keyword)</option>
                <option value="mcq">mcq (Multiple Choice)</option>
                <option value="drag_match">drag_match (Match Pairs)</option>
                <option value="drag_order">drag_order (Sequence Order)</option>
              </select>
            </div>

            <div className="flex items-end justify-between gap-2 pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={qDraft.isActive}
                  onChange={(e) => setQDraft({ ...qDraft, isActive: e.target.checked })}
                  className="h-4 w-4 accent-slate-900"
                />
                Variant Active
              </label>

              <button
                type="button"
                onClick={() => {
                  if (!qDraft.rawJsonMode) {
                    const built = buildConfigsFromDraft(qDraft);
                    if (built.ok) {
                      setQDraft({
                        ...qDraft,
                        rawJsonMode: true,
                        rawPublicJson: JSON.stringify(built.publicConfig, null, 2),
                        rawSecretJson: JSON.stringify(built.secretConfig, null, 2),
                      });
                      return;
                    }
                  }
                  setQDraft({ ...qDraft, rawJsonMode: !qDraft.rawJsonMode });
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                {qDraft.rawJsonMode ? "Guided Form" : "Raw JSON"}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
              Narrative Clue Text (Shown to Student) *
            </label>
            <textarea
              required
              rows={3}
              maxLength={2000}
              value={qDraft.narrativeText}
              onChange={(e) => setQDraft({ ...qDraft, narrativeText: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          {qDraft.rawJsonMode ? (
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  publicConfigJson
                </label>
                <textarea
                  rows={10}
                  value={qDraft.rawPublicJson}
                  onChange={(e) => setQDraft({ ...qDraft, rawPublicJson: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white p-2.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  secretConfigJson (Server Only)
                </label>
                <textarea
                  rows={10}
                  value={qDraft.rawSecretJson}
                  onChange={(e) => setQDraft({ ...qDraft, rawSecretJson: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white p-2.5 font-mono text-xs"
                />
              </div>
            </div>
          ) : qDraft.questionType === "open_text" ? (
            <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Textarea Placeholder
                  </label>
                  <input
                    value={qDraft.otPlaceholder}
                    onChange={(e) => setQDraft({ ...qDraft, otPlaceholder: e.target.value })}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                      Min Chars
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={qDraft.otMinChars}
                      onChange={(e) =>
                        setQDraft({ ...qDraft, otMinChars: Number(e.target.value) || 15 })
                      }
                      className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                      Max Chars
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={2000}
                      value={qDraft.otMaxChars}
                      onChange={(e) =>
                        setQDraft({ ...qDraft, otMaxChars: Number(e.target.value) || 500 })
                      }
                      className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Public Guidance Tip (Optional)
                </label>
                <input
                  value={qDraft.otGuidanceTip}
                  onChange={(e) => setQDraft({ ...qDraft, otGuidanceTip: e.target.value })}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="ot-checklist"
                  className="mb-1 block text-xs font-bold uppercase text-slate-600"
                >
                  Public Answer Checklist (1 per line, max 5, shown instead of the tip)
                </label>
                <textarea
                  id="ot-checklist"
                  rows={2}
                  value={qDraft.otChecklistText}
                  onChange={(e) => setQDraft({ ...qDraft, otChecklistText: e.target.value })}
                  placeholder="Say what each rubric criterion wants, in the player's words"
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm"
                />
              </div>

              <div className="space-y-3 border-t border-blue-200 pt-3">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-800">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Server-Only Rubric &amp; Reference Facts
                </p>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Booth Reference Facts (1 fact per line, min 1) *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={qDraft.otReferenceFactsText}
                    onChange={(e) =>
                      setQDraft({ ...qDraft, otReferenceFactsText: e.target.value })
                    }
                    placeholder="C43 showcases computer vision object detection and predictive analytics dashboards."
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-600">
                      Weighted Rubric Criteria (Weights must sum to 1.00 — Current:{" "}
                      <span
                        className={
                          Math.abs(rubricWeightSum - 1) <= 0.02
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }
                      >
                        {rubricWeightSum.toFixed(2)}
                      </span>
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQDraft({
                          ...qDraft,
                          otRubricCriteria: [
                            ...qDraft.otRubricCriteria,
                            {
                              id: `crit_${qDraft.otRubricCriteria.length + 1}`,
                              label: "",
                              weight: 0.2,
                              depthGuide: "",
                            },
                          ],
                        })
                      }
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" /> Add Criterion
                    </button>
                  </div>

                  <div className="space-y-2">
                    {qDraft.otRubricCriteria.map((crit, cIdx) => (
                      <div
                        key={cIdx}
                        className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div className="grid gap-2 sm:grid-cols-6">
                          <input
                            required
                            value={crit.id}
                            onChange={(e) => {
                              const next = [...qDraft.otRubricCriteria];
                              next[cIdx] = { ...crit, id: e.target.value };
                              setQDraft({ ...qDraft, otRubricCriteria: next });
                            }}
                            placeholder="criterion_id"
                            className="min-h-9 rounded-lg border border-slate-300 px-2 font-mono text-xs sm:col-span-2"
                          />
                          <input
                            required
                            value={crit.label}
                            onChange={(e) => {
                              const next = [...qDraft.otRubricCriteria];
                              next[cIdx] = { ...crit, label: e.target.value };
                              setQDraft({ ...qDraft, otRubricCriteria: next });
                            }}
                            placeholder="Criterion label"
                            className="min-h-9 rounded-lg border border-slate-300 px-2 text-xs font-semibold sm:col-span-3"
                          />
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.05"
                              min="0.05"
                              max="1"
                              required
                              value={crit.weight}
                              onChange={(e) => {
                                const next = [...qDraft.otRubricCriteria];
                                next[cIdx] = {
                                  ...crit,
                                  weight: Number(e.target.value) || 0,
                                };
                                setQDraft({ ...qDraft, otRubricCriteria: next });
                              }}
                              className="min-h-9 w-full rounded-lg border border-slate-300 px-2 text-xs font-bold"
                            />
                            {qDraft.otRubricCriteria.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setQDraft({
                                    ...qDraft,
                                    otRubricCriteria: qDraft.otRubricCriteria.filter(
                                      (_, i) => i !== cIdx
                                    ),
                                  })
                                }
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <input
                          required
                          value={crit.depthGuide}
                          onChange={(e) => {
                            const next = [...qDraft.otRubricCriteria];
                            next[cIdx] = { ...crit, depthGuide: e.target.value };
                            setQDraft({ ...qDraft, otRubricCriteria: next });
                          }}
                          placeholder="What counts as Vague and as Clear here (e.g. Vague: 'stops hackers'. Clear: names a demo)"
                          className="min-h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Generic Example Warning (Anti-Surface Anchor) *
                  </label>
                  <input
                    required
                    value={qDraft.otGenericWarning}
                    onChange={(e) =>
                      setQDraft({ ...qDraft, otGenericWarning: e.target.value })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                  />
                </div>
              </div>
            </div>
          ) : qDraft.questionType === "short_text" ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Input Placeholder
                  </label>
                  <input
                    value={qDraft.stPlaceholder}
                    onChange={(e) => setQDraft({ ...qDraft, stPlaceholder: e.target.value })}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Helper Text
                  </label>
                  <input
                    value={qDraft.stHelperText}
                    onChange={(e) => setQDraft({ ...qDraft, stHelperText: e.target.value })}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Accepted Answers (1 per line) *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={qDraft.stAcceptedAnswersText}
                    onChange={(e) =>
                      setQDraft({ ...qDraft, stAcceptedAnswersText: e.target.value })
                    }
                    placeholder="FIREWALL&#10;ZERO TRUST"
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Match Mode
                  </label>
                  <select
                    value={qDraft.stMatchMode}
                    onChange={(e) =>
                      setQDraft({
                        ...qDraft,
                        stMatchMode: e.target.value as
                          | "exact_normalized"
                          | "contains_keyword",
                      })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="exact_normalized">exact_normalized</option>
                    <option value="contains_keyword">contains_keyword</option>
                  </select>
                </div>
              </div>
            </div>
          ) : qDraft.questionType === "mcq" ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  MCQ Question *
                </label>
                <input
                  required
                  value={qDraft.mcqQuestion}
                  onChange={(e) => setQDraft({ ...qDraft, mcqQuestion: e.target.value })}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-600">
                    Options (2–6) &amp; Correct Option *
                  </span>
                  {qDraft.mcqOptions.length < 6 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const nextChar = String.fromCharCode(97 + qDraft.mcqOptions.length);
                        setQDraft({
                          ...qDraft,
                          mcqOptions: [...qDraft.mcqOptions, { id: nextChar, text: "" }],
                        });
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" /> Add Option
                    </button>
                  ) : null}
                </div>

                {qDraft.mcqOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="mcq-correct"
                      checked={qDraft.mcqCorrectOptionId === opt.id}
                      onChange={() =>
                        setQDraft({ ...qDraft, mcqCorrectOptionId: opt.id })
                      }
                      aria-label={`Mark option ${opt.id} as correct`}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <input
                      required
                      value={opt.id}
                      onChange={(e) => {
                        const next = [...qDraft.mcqOptions];
                        const oldId = opt.id;
                        next[idx] = { ...opt, id: e.target.value };
                        setQDraft({
                          ...qDraft,
                          mcqOptions: next,
                          mcqCorrectOptionId:
                            qDraft.mcqCorrectOptionId === oldId
                              ? e.target.value
                              : qDraft.mcqCorrectOptionId,
                        });
                      }}
                      className="min-h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                    <input
                      required
                      value={opt.text}
                      onChange={(e) => {
                        const next = [...qDraft.mcqOptions];
                        next[idx] = { ...opt, text: e.target.value };
                        setQDraft({ ...qDraft, mcqOptions: next });
                      }}
                      placeholder={`Option ${opt.id} text`}
                      className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                    {qDraft.mcqOptions.length > 2 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQDraft({
                            ...qDraft,
                            mcqOptions: qDraft.mcqOptions.filter((_, i) => i !== idx),
                          })
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Explanation On Solve (Optional)
                </label>
                <input
                  value={qDraft.mcqExplanation}
                  onChange={(e) => setQDraft({ ...qDraft, mcqExplanation: e.target.value })}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
            </div>
          ) : qDraft.questionType === "drag_match" ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Match Prompt *
                </label>
                <input
                  required
                  value={qDraft.dmPrompt}
                  onChange={(e) => setQDraft({ ...qDraft, dmPrompt: e.target.value })}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-600">Left Items</span>
                    {qDraft.dmLeftItems.length < 8 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQDraft({
                            ...qDraft,
                            dmLeftItems: [
                              ...qDraft.dmLeftItems,
                              { id: `l${qDraft.dmLeftItems.length + 1}`, text: "" },
                            ],
                          })
                        }
                        className="text-xs font-bold text-blue-600 hover:underline"
                      >
                        + Add Left
                      </button>
                    ) : null}
                  </div>
                  {qDraft.dmLeftItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        required
                        value={item.id}
                        onChange={(e) => {
                          const next = [...qDraft.dmLeftItems];
                          next[idx] = { ...item, id: e.target.value };
                          setQDraft({ ...qDraft, dmLeftItems: next });
                        }}
                        className="min-h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                      />
                      <input
                        required
                        value={item.text}
                        onChange={(e) => {
                          const next = [...qDraft.dmLeftItems];
                          next[idx] = { ...item, text: e.target.value };
                          setQDraft({ ...qDraft, dmLeftItems: next });
                        }}
                        placeholder="Left text"
                        className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-600">Right Items</span>
                    {qDraft.dmRightItems.length < 8 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQDraft({
                            ...qDraft,
                            dmRightItems: [
                              ...qDraft.dmRightItems,
                              { id: `r${qDraft.dmRightItems.length + 1}`, text: "" },
                            ],
                          })
                        }
                        className="text-xs font-bold text-blue-600 hover:underline"
                      >
                        + Add Right
                      </button>
                    ) : null}
                  </div>
                  {qDraft.dmRightItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        required
                        value={item.id}
                        onChange={(e) => {
                          const next = [...qDraft.dmRightItems];
                          next[idx] = { ...item, id: e.target.value };
                          setQDraft({ ...qDraft, dmRightItems: next });
                        }}
                        className="min-h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                      />
                      <input
                        required
                        value={item.text}
                        onChange={(e) => {
                          const next = [...qDraft.dmRightItems];
                          next[idx] = { ...item, text: e.target.value };
                          setQDraft({ ...qDraft, dmRightItems: next });
                        }}
                        placeholder="Right text"
                        className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-2">
                <p className="text-xs font-bold uppercase text-slate-600">
                  Correct Pair Mapping (Server Only)
                </p>
                {qDraft.dmLeftItems.map((left) => (
                  <div key={left.id} className="flex items-center gap-2 text-xs">
                    <span className="w-40 truncate font-semibold text-slate-800">
                      {left.text || left.id}
                    </span>
                    <span>→</span>
                    <select
                      value={qDraft.dmCorrectPairs[left.id] ?? ""}
                      onChange={(e) =>
                        setQDraft({
                          ...qDraft,
                          dmCorrectPairs: {
                            ...qDraft.dmCorrectPairs,
                            [left.id]: e.target.value,
                          },
                        })
                      }
                      className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                    >
                      <option value="">Select right item...</option>
                      {qDraft.dmRightItems.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.id}: {r.text || "(empty)"}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Sequence Prompt *
                </label>
                <input
                  required
                  value={qDraft.doPrompt}
                  onChange={(e) => setQDraft({ ...qDraft, doPrompt: e.target.value })}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-600">
                    Cards (2–8)
                  </span>
                  {qDraft.doItems.length < 8 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const newId = `s${qDraft.doItems.length + 1}`;
                        setQDraft({
                          ...qDraft,
                          doItems: [...qDraft.doItems, { id: newId, text: "" }],
                          doCorrectOrder: [...qDraft.doCorrectOrder, newId],
                        });
                      }}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      + Add Step Card
                    </button>
                  ) : null}
                </div>

                {qDraft.doItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      required
                      value={item.id}
                      onChange={(e) => {
                        const oldId = item.id;
                        const nextItems = [...qDraft.doItems];
                        nextItems[idx] = { ...item, id: e.target.value };
                        setQDraft({
                          ...qDraft,
                          doItems: nextItems,
                          doCorrectOrder: qDraft.doCorrectOrder.map((id) =>
                            id === oldId ? e.target.value : id
                          ),
                        });
                      }}
                      className="min-h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                    <input
                      required
                      value={item.text}
                      onChange={(e) => {
                        const nextItems = [...qDraft.doItems];
                        nextItems[idx] = { ...item, text: e.target.value };
                        setQDraft({ ...qDraft, doItems: nextItems });
                      }}
                      placeholder="Step label shown on phone"
                      className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-2">
                <p className="text-xs font-bold uppercase text-slate-600">
                  Correct Order (Top = Step 1)
                </p>
                {qDraft.doCorrectOrder.map((id, idx) => {
                  const found = qDraft.doItems.find((i) => i.id === id);
                  return (
                    <div
                      key={`${id}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    >
                      <span>
                        <strong>#{idx + 1}</strong>{" "}
                        <code className="font-mono text-slate-500">{id}</code> —{" "}
                        {found?.text || "(empty)"}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...qDraft.doCorrectOrder];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setQDraft({ ...qDraft, doCorrectOrder: next });
                          }}
                          className="rounded border border-slate-200 p-1 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === qDraft.doCorrectOrder.length - 1}
                          onClick={() => {
                            const next = [...qDraft.doCorrectOrder];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setQDraft({ ...qDraft, doCorrectOrder: next });
                          }}
                          className="rounded border border-slate-200 p-1 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
              AI Hint Context (Server Only — Never Reveal Exact Answer!)
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={qDraft.aiHintContext}
              onChange={(e) => setQDraft({ ...qDraft, aiHintContext: e.target.value })}
              placeholder="Guide Gemini on how to nudge the visitor toward the physical booth or display..."
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setQModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Question Variant"}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        open={Boolean(deleteBoothTarget)}
        onClose={() => setDeleteBoothTarget(null)}
        title="Delete Booth?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Delete <strong>{deleteBoothTarget?.title}</strong> and its variants? If players have already been assigned this booth, deactivate it instead.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteBoothTarget(null)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDeleteBooth()}
              className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700"
            >
              Delete Booth
            </button>
          </div>
        </div>
      </AdminDialog>

      <AdminDialog
        open={Boolean(deleteQTarget)}
        onClose={() => setDeleteQTarget(null)}
        title="Delete Question Variant?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Delete <strong>{deleteQTarget?.promptTitle}</strong> ({deleteQTarget?.variantLabel})?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteQTarget(null)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDeleteQuestion()}
              className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700"
            >
              Delete Variant
            </button>
          </div>
        </div>
      </AdminDialog>
    </div>
  );
}
