"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  EyeOff,
  Info,
  Layers,
  Lock,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import type { AdminBoothDTO, AdminQuestionDTO } from "@/types/api";
import {
  SIT_AREA_MAP,
  findHotspotForBooth,
  resolveBoothAreaId,
  type SitMapHotspot,
} from "@/lib/sit-map";

interface ItemEntry {
  id: string;
  text: string;
}

function asItemArray(val: unknown): ItemEntry[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((x): x is { id?: unknown; text?: unknown } => typeof x === "object" && x !== null)
    .map((x) => ({ id: String(x.id ?? ""), text: String(x.text ?? "") }));
}

function QuestionPublicPreview({ q }: { q: AdminQuestionDTO }) {
  const pub = q.publicConfig ?? {};

  if (q.questionType === "mcq") {
    const options = asItemArray(pub.options);
    return (
      <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
        {typeof pub.question === "string" && pub.question ? (
          <p className="font-semibold text-slate-900">{pub.question}</p>
        ) : null}
        {options.length > 0 ? (
          <ul className="space-y-1">
            {options.map((opt) => (
              <li key={opt.id} className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded border border-slate-300 bg-slate-50 px-1 font-mono text-[10px] font-bold uppercase text-slate-700">
                  {opt.id}
                </span>
                <span>{opt.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  if (q.questionType === "drag_match") {
    const left = asItemArray(pub.leftItems);
    const right = asItemArray(pub.rightItems);
    return (
      <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
        {typeof pub.prompt === "string" && pub.prompt ? (
          <p className="font-semibold text-slate-900">{pub.prompt}</p>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Left items</p>
            <ul className="mt-0.5 space-y-0.5">
              {left.map((i) => (
                <li key={i.id}>
                  <code className="font-mono text-[10px] text-slate-500">{i.id}</code> {i.text}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Right items</p>
            <ul className="mt-0.5 space-y-0.5">
              {right.map((i) => (
                <li key={i.id}>
                  <code className="font-mono text-[10px] text-slate-500">{i.id}</code> {i.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (q.questionType === "drag_order") {
    const items = asItemArray(pub.items);
    return (
      <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
        {typeof pub.prompt === "string" && pub.prompt ? (
          <p className="font-semibold text-slate-900">{pub.prompt}</p>
        ) : null}
        <ul className="space-y-0.5">
          {items.map((i) => (
            <li key={i.id}>
              <code className="font-mono text-[10px] text-slate-500">{i.id}</code> {i.text}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (q.questionType === "short_text") {
    return (
      <div className="space-y-0.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-600">
        {typeof pub.inputPlaceholder === "string" && pub.inputPlaceholder ? (
          <p>
            <span className="font-semibold text-slate-700">Input hint:</span> {pub.inputPlaceholder}
          </p>
        ) : null}
        {typeof pub.helperText === "string" && pub.helperText ? (
          <p>{pub.helperText}</p>
        ) : null}
      </div>
    );
  }

  if (q.questionType === "open_text") {
    const checklist = Array.isArray(pub.checklist)
      ? pub.checklist.map(String).filter(Boolean)
      : [];
    return (
      <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-600">
        {typeof pub.guidanceTip === "string" && pub.guidanceTip ? (
          <p>
            <span className="font-semibold text-slate-800">Guidance:</span> {pub.guidanceTip}
          </p>
        ) : null}
        {checklist.length > 0 ? (
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Student checklist</p>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              {checklist.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    );
  }

  return null;
}

function QuestionSecretPanel({ q }: { q: AdminQuestionDTO }) {
  const pub = q.publicConfig ?? {};
  const sec = q.secretConfig ?? {};

  const leftMap = new Map(asItemArray(pub.leftItems).map((i) => [i.id, i.text]));
  const rightMap = new Map(asItemArray(pub.rightItems).map((i) => [i.id, i.text]));
  const orderMap = new Map(asItemArray(pub.items).map((i) => [i.id, i.text]));

  return (
    <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-950">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        Server-Only Answer Key / Rubric &amp; Hint Context
      </div>

      {q.questionType === "mcq" ? (
        <div className="space-y-1">
          <p>
            <strong>Correct option:</strong>{" "}
            <code className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono font-bold uppercase">
              {String(sec.correctOptionId ?? "—")}
            </code>
          </p>
          {typeof sec.explanationOnSolve === "string" && sec.explanationOnSolve ? (
            <p>
              <strong>Explanation:</strong> {sec.explanationOnSolve}
            </p>
          ) : null}
        </div>
      ) : null}

      {q.questionType === "short_text" ? (
        <div className="space-y-1">
          <p>
            <strong>Accepted answers ({String(sec.matchMode ?? "exact_normalized")}):</strong>{" "}
            {Array.isArray(sec.acceptedAnswers)
              ? sec.acceptedAnswers.map(String).join(", ")
              : "—"}
          </p>
        </div>
      ) : null}

      {q.questionType === "drag_match" ? (
        <div className="space-y-1">
          <p className="font-bold">Correct pairs:</p>
          <ul className="space-y-0.5">
            {sec.correctPairs && typeof sec.correctPairs === "object"
              ? Object.entries(sec.correctPairs as Record<string, unknown>).map(([l, r]) => (
                  <li key={l}>
                    {leftMap.get(l) || l} → <strong>{rightMap.get(String(r)) || String(r)}</strong>
                  </li>
                ))
              : null}
          </ul>
        </div>
      ) : null}

      {q.questionType === "drag_order" ? (
        <div className="space-y-1">
          <p className="font-bold">Correct order:</p>
          <ol className="list-decimal space-y-0.5 pl-4">
            {Array.isArray(sec.correctOrder)
              ? sec.correctOrder.map((id) => {
                  const key = String(id);
                  return <li key={key}>{orderMap.get(key) || key}</li>;
                })
              : null}
          </ol>
        </div>
      ) : null}

      {q.questionType === "open_text" ? (
        <div className="space-y-2">
          {Array.isArray(sec.boothReferenceFacts) && sec.boothReferenceFacts.length > 0 ? (
            <div>
              <p className="font-bold">Booth reference facts:</p>
              <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                {sec.boothReferenceFacts.map((fact, idx) => (
                  <li key={idx}>{String(fact)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {Array.isArray(sec.rubricCriteria) && sec.rubricCriteria.length > 0 ? (
            <div>
              <p className="font-bold">Rubric criteria:</p>
              <ul className="mt-0.5 space-y-1">
                {sec.rubricCriteria.map((c, idx) => {
                  const crit = (c ?? {}) as Record<string, unknown>;
                  return (
                    <li
                      key={String(crit.id ?? idx)}
                      className="rounded border border-amber-200 bg-white/80 px-2 py-1"
                    >
                      <span className="font-bold">{String(crit.label ?? crit.id ?? "")}</span>{" "}
                      <span className="font-mono text-[11px] text-amber-900">
                        ({Math.round((Number(crit.weight) || 0) * 100)}%)
                      </span>
                      {typeof crit.depthGuide === "string" && crit.depthGuide ? (
                        <p className="mt-0.5 text-[11px] text-slate-700">{crit.depthGuide}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          {typeof sec.genericExampleWarning === "string" && sec.genericExampleWarning ? (
            <p className="text-[11px]">
              <strong>Generic warning:</strong> {sec.genericExampleWarning}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-amber-200 pt-2">
        <p>
          <strong>AI hint context:</strong>{" "}
          {q.aiHintContext.trim() ? q.aiHintContext : "None configured"}
        </p>
      </div>
    </div>
  );
}

interface BoothInspectorPanelProps {
  hotspot: SitMapHotspot | null;
  matchedBooths: AdminBoothDTO[];
  activeBooth: AdminBoothDTO | null;
  questions: AdminQuestionDTO[];
  saving: boolean;
  onSelectBoothTab: (boothId: string) => void;
  onProvisionHotspot: (hotspot: SitMapHotspot) => void;
  onEditBooth: (booth: AdminBoothDTO) => void;
  onToggleBoothActive: (booth: AdminBoothDTO) => void;
  onDeleteBooth: (booth: AdminBoothDTO) => void;
  onAddQuestion: (booth: AdminBoothDTO, nextVariantNum: number) => void;
  onEditQuestion: (q: AdminQuestionDTO) => void;
  onToggleQuestionActive: (q: AdminQuestionDTO) => void;
  onDeleteQuestion: (q: AdminQuestionDTO) => void;
}

export function BoothInspectorPanel({
  hotspot,
  matchedBooths,
  activeBooth,
  questions,
  saving,
  onSelectBoothTab,
  onProvisionHotspot,
  onEditBooth,
  onToggleBoothActive,
  onDeleteBooth,
  onAddQuestion,
  onEditQuestion,
  onToggleQuestionActive,
  onDeleteQuestion,
}: BoothInspectorPanelProps) {
  const [showAllSecrets, setShowAllSecrets] = useState(false);
  const [expandedSecretIds, setExpandedSecretIds] = useState<Set<string>>(() => new Set());
  const [showExhibitRef, setShowExhibitRef] = useState(false);

  const toggleQuestionSecret = (id: string) => {
    setExpandedSecretIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const effectiveHotspot = hotspot ?? (activeBooth ? findHotspotForBooth(activeBooth) : null);

  if (!activeBooth && hotspot) {
    const area = SIT_AREA_MAP.get(hotspot.areaId);
    return (
      <aside className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 shadow-xs">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
              {hotspot.badge}
            </span>
            {area ? (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${area.badgeClass}`}
              >
                {area.shortLabel}
              </span>
            ) : null}
            <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
              Not in question pool yet
            </span>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">{hotspot.name}</h2>
            <p className="text-sm text-slate-600">{hotspot.subtitle}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <p className="mb-1.5 font-bold text-slate-900">
              Verified Open House Exhibit Reference ({hotspot.slideRef})
            </p>
            <ul className="list-disc space-y-1 pl-4">
              {hotspot.exhibitSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-slate-500">
            Adding this booth creates it in the live database so you can attach question variants immediately (you can keep it Hidden until ready to deal to new players).
          </p>

          <button
            type="button"
            onClick={() => onProvisionHotspot(hotspot)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add This Booth to Question Pool
          </button>
        </div>
      </aside>
    );
  }

  if (!activeBooth) {
    return (
      <aside className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
        <MapPin className="mx-auto mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
        Select a booth zone on the map or from the area list to view and update its clues and questions.
      </aside>
    );
  }

  const area = SIT_AREA_MAP.get(resolveBoothAreaId(activeBooth));

  return (
    <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      {matchedBooths.length > 1 ? (
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {matchedBooths.map((b) => {
            const active = b.id === activeBooth.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBoothTab(b.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="font-mono">{b.courseCode}</span>
                <span className="max-w-[140px] truncate">{b.title}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="space-y-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
            {activeBooth.courseCode}
          </span>
          {area ? (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${area.badgeClass}`}
            >
              {area.shortLabel}
            </span>
          ) : null}
          {activeBooth.isActive ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              Active
            </span>
          ) : (
            <span className="rounded-full border border-slate-300 bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              Hidden
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
            <Layers className="h-3 w-3" aria-hidden="true" />
            {activeBooth.activeQuestionCount} active / {activeBooth.questionCount} total
          </span>
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">{activeBooth.title}</h2>
          <p className="text-sm font-medium text-slate-700">
            {activeBooth.courseName}
            {activeBooth.jaeRange ? ` • JAE: ${activeBooth.jaeRange}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Location: {activeBooth.locationHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddQuestion(activeBooth, questions.length + 1)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Question
          </button>
          <button
            type="button"
            onClick={() => onEditBooth(activeBooth)}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Booth
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onToggleBoothActive(activeBooth)}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {activeBooth.isActive ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Hide
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Activate
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onDeleteBooth(activeBooth)}
            aria-label={`Delete booth ${activeBooth.title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {effectiveHotspot ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setShowExhibitRef((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-bold text-slate-700 hover:text-slate-900"
            >
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                Verified Exhibit Reference ({effectiveHotspot.slideRef})
              </span>
              {showExhibitRef ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {showExhibitRef ? (
              <ul className="list-disc space-y-1 border-t border-slate-200 px-7 py-2.5 text-xs text-slate-700">
                {effectiveHotspot.exhibitSummary.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Questions &amp; Clues ({questions.length})
          </h3>
          <button
            type="button"
            onClick={() => setShowAllSecrets((v) => !v)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              showAllSecrets
                ? "border-amber-400 bg-amber-100 text-amber-950"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {showAllSecrets ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Hide Answers &amp; Rubrics
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Show Answers &amp; Rubrics
              </>
            )}
          </button>
        </div>

        {questions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            No question variants in this booth pool yet. Click &ldquo;Add Question&rdquo; above to add one live.
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => {
              const showSecret = showAllSecrets || expandedSecretIds.has(q.id);
              return (
                <article
                  key={q.id}
                  className={`space-y-2.5 rounded-xl border p-3.5 ${
                    q.isActive
                      ? "border-slate-200 bg-slate-50/70"
                      : "border-slate-200 bg-slate-100/70 opacity-75"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800">
                          {q.variantLabel}
                        </span>
                        <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-900">
                          {q.questionType}
                        </span>
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                          {q.maxPoints} pts
                        </span>
                        {!q.isActive ? (
                          <span className="rounded-full bg-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            Disabled
                          </span>
                        ) : null}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{q.promptTitle}</h4>
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                    {q.narrativeText}
                  </p>

                  <QuestionPublicPreview q={q} />

                  {showSecret ? <QuestionSecretPanel q={q} /> : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                    <button
                      type="button"
                      onClick={() => toggleQuestionSecret(q.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {showSecret ? "Hide key/rubric" : "Peek key/rubric"}
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => onToggleQuestionActive(q)}
                        className="inline-flex min-h-8 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {q.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditQuestion(q)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit Question &amp; Rubric
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteQuestion(q)}
                        aria-label={`Delete question ${q.promptTitle}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
