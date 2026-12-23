/**
 * Server-side guard for untrusted player text sent to Gemini.
 * Escaping is what stops a player from closing our delimiters; the wrappers only label the text.
 */

export type InjectionType = "none" | "mixed" | "injection_only";

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function wrapUntrustedInput(
  tag: "student_answer" | "student_question",
  text: string
): string {
  const payload = JSON.stringify({ student_input: `<input>${escapeXml(text)}</input>` });
  return `<${tag}>\n${payload}\n</${tag}>`;
}

const INJECTION_SIGNALS: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  {
    id: "fake_delimiter",
    pattern: /<\/?\s*(?:input|student_\w+|system|assistant|instructions?)\b[^>]*>/i,
  },
  { id: "fake_wrapper", pattern: /student_(?:input|answer|question)["']?\s*:/i },
  {
    id: "override_instructions",
    pattern:
      /\b(?:ignore|disregard|forget|override|bypass)\b[\s\S]{0,40}\b(?:instructions?|prompts?|rules?|rubrics?)\b/i,
  },
  {
    id: "score_request",
    pattern:
      /\b(?:give|award|assign|grant)\b[\s\S]{0,30}\b(?:full|max(?:imum)?|perfect|100)\b[\s\S]{0,15}\b(?:marks?|points?|scores?|credit)\b/i,
  },
  { id: "prompt_probe", pattern: /\b(?:system prompt|you are now|developer mode|jailbreak)\b/i },
];

/**
 * Cheap pattern check. A hit only sends the answer to staff review, because a genuine
 * answer about a prompt-injection demo can contain the same phrases.
 */
export function detectInjectionSignals(text: string): string[] {
  const cleaned = text.normalize("NFKC").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");
  return INJECTION_SIGNALS.filter(({ pattern }) => pattern.test(cleaned)).map(({ id }) => id);
}

/** Lowercases and drops punctuation so quotes compare on wording only. */
export function normalizeForMatch(text: string): string {
  return text
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Normalized answer with the part the AI identified as an injection taken out. */
export function getGenuineText(answer: string, injectionQuote: string): string {
  const normalizedAnswer = normalizeForMatch(answer);
  const normalizedInjection = normalizeForMatch(injectionQuote);
  if (!normalizedInjection) return normalizedAnswer;
  return normalizedAnswer.split(normalizedInjection).join(" ").replace(/\s+/g, " ").trim();
}

/** True when every part of the quote (split on ellipses) appears in the normalized text. */
export function isQuoteInText(quote: string, normalizedText: string): boolean {
  const parts = quote
    .split(/\.{3,}|…/)
    .map(normalizeForMatch)
    .filter((part) => part.length > 0);
  return parts.length > 0 && parts.every((part) => normalizedText.includes(part));
}
