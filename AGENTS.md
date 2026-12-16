# AGENTS.md — AI Coding Agent Instructions (`nypai_oh`)

Welcome! This repository houses **Discovery Quest**, the interactive mobile-first Cluedo/scavenger hunt and waiting-room party game web application for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**, built by the **NYP AI** team.

Before generating, refactoring, or planning any code, **read the canonical v2 specs in order**:

1. **[docs/START_HERE.md](./docs/START_HERE.md)** — Onboarding summary, v1 → v2 delta, confirmed vs. TBD decisions, and current branch status.
2. **[docs/PRD.md](./docs/PRD.md)** — Product Requirements Document (v2.0): staggered self-started runs, hard room return cutoff, SIT booth question pools, 4-layer recovery & Admin Rescue, explainable LLM grading & Responsible AI scoring math, and Waiting-Room TV + phone party games (*Death by AI*).
3. **[docs/TSD.md](./docs/TSD.md)** — Technical Specification & Architecture Design Document (**TSD / ADD v2.0**): locked-in tech stack, canonical directory layout, Drizzle + Turso (`@libsql/client`) schema, auth/role matrix (`player`, `booth`, `admin`), REST API contracts, `@google/genai` grading/hint patterns, and pluggable question & party-game contracts.
4. **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)** — v1 → v2 migration map, Phase 1 foundation deliverables, parallel developer/agent tracks (`A`–`E`) file-ownership matrix, kickoff prompts, and verification checklist.
5. **[docs/VERIFICATION_CHECKLIST.md](./docs/VERIFICATION_CHECKLIST.md)** — Technical Definition of Done, full API/page contract audit table, and per-task verification checklists (`T-01`–`T-16`).

> **Current Migration Note:** Existing code in `src/` on `main` reflects **v1** schema and Admin APIs (`clues` / `reward_tiers` / shared session timer). **Phase 1** in `docs/IMPLEMENTATION_PLAN.md` upgrades `src/db/schema.ts`, `src/types/**`, `src/db/seed.ts`, and core `src/lib/game/**` to v2 before Tracks `A`–`E` build on top of it.

---

## 1. Locked-In Tech Stack (Do Not Deviate)

* **Framework:** Next.js `15+` (App Router) + React `19` + TypeScript `5` (`strict: true`)
* **Styling & UI:** Tailwind CSS `v4` + `lucide-react` + `qrcode.react`
* **Database:** Turso / libSQL via `@libsql/client` + `drizzle-orm` + `drizzle-kit` (defaults to local `file:./data/quest.db` in dev, hosted Turso `libsql://` in Vercel production)
* **Hosting:** Vercel (Free Hobby tier) + Turso (Free tier)
* **Validation & IDs:** `zod` + `nanoid`
* **AI SDK:** `@google/genai` (`>= 3.5.0`) using the stable **`v1` Interactions API** (`ai.interactions.create(...)`)
* **Default AI Model:** `process.env.GEMINI_MODEL || "gemini-4-hydrogen"` *(or `"gemini-3.5-flash-lite"` for ultra-high throughput)*
* **Package Manager:** `npm` *(Windows PowerShell tip: if script execution policy blocks `npm.ps1`, invoke `npm.cmd` instead)*

### Strictly Forbidden Packages & Patterns
* **NEVER** install or import `@google/generative-ai` (deprecated legacy SDK) or call `getGenerativeModel()`.
* **NEVER** use deprecated Gemini model IDs (`gemini-1.5-*`, `gemini-2.0-*`, `gemini-2.5-*`). Always default to `gemini-4-hydrogen` (or `gemini-3.5-flash-lite`).
* **NEVER** introduce `better-sqlite3` native C++ addons (breaks Vercel serverless builds), Prisma, external Postgres/Supabase/Firebase dependencies, Redux, or heavy CSS component frameworks unless explicitly requested by the user.

---

## 2. Eight Non-Negotiable Architectural Invariants (v2)

1. **Server-Authoritative Per-Player Time & Hard Room Cutoff:**
   * All timestamps in SQLite/libSQL are Unix epoch milliseconds (`integer`).
   * A player's timer starts **only** when they tap Start (`runStatus = 'running'`, `runStartedAt = now`), and `runEndsAt = min(now + allocatedDurationMs, session.hardPlayCutoffAt)` (unless an Admin explicitly overrides/rescues).
   * While `runStatus === 'not_started'`, `GET /api/state` **must** return `assignments: []` (questions remain hidden until the player starts).
   * Players **cannot pause** their own timer. Only an Admin can pause (`pausedRemainingMs`), resume, or adjust a player's timer.
   * Every submission check **must** compare server `Date.now() <= player.runEndsAt` while `player.runStatus === 'running'` and `session.status === 'active'`.
   * Client countdown timers **must** compute `clockOffsetMs = serverNow - Date.now()` from `GET /api/state` so skewed phone clocks never break the timer.

2. **Column-Level Secret Isolation (Zero DevTools Cheating):**
   * `questions.secretConfigJson` (accepted answers, correct MCQ option IDs, drag-match/order solutions, LLM grading rubrics, and `boothReferenceFacts`) and `questions.aiHintContext` are **server-only**.
   * **Never** pass raw `questions` table rows directly to client components or public `/api/state` or `/api/questions/[assignmentId]` responses — always map through explicit public DTO sanitizers.

3. **Anti-Copying Booth Question Pools (`booths` → `questions` → `player_assignments`):**
   * Each physical SIT booth has a **pool of multiple question variants** (`questions.boothId`).
   * When a player joins (or is provisioned via Admin rescue), the server assigns **at most 1 variant per active booth** into `player_assignments` using balanced distribution across variants and a deterministic per-player booth order shuffle (`player_assignments.displayOrder`), preventing group copying and booth crowding.

4. **Responsible AI Grading & Deterministic Scoring Separation:**
   * Open-ended (`open_text`) answers are evaluated by Gemini (`@google/genai >= 3.5.0`) against structured per-question rubrics (`boothReferenceFacts` + weighted criteria + depth bands), returning **structured JSON only** (`criteriaScores[]` with `evidenceQuote` & `reason`, `depthBand`, `flags`, `playerFeedback`, `improvementTip`).
   * **Never** allow an LLM to compute final quest points, time bonuses, hint penalties, or reward tiers. Deterministic backend TypeScript (`src/lib/game/scoring-engine.ts` + `src/lib/game/tier-engine.ts`) performs **all** arithmetic from `sessions.scoringConfigJson`.
   * Wrap student input in XML delimiters (`<student_answer>...</student_answer>`) against prompt injection, never penalize Singlish/minor typos/bullet formatting, store full `gradingAuditJson`, display transparent "Why I got this score" breakdowns to players with a "Flag for Facilitator" option, support Admin Human-in-the-Loop score overrides, and degrade gracefully to `pending_review` if Gemini times out.
   * In `hint-service.ts`, pass `system_instruction` and `generation_config` on **every** `ai.interactions.create()` call (they are interaction-scoped in `@google/genai >= 3.0`), and scrub exact secret answers (`>= 3` chars) from AI hint replies before returning them.

5. **Per-Question AI Hint Accounting & Non-Penalizing Party Games:**
   * `ai_hint_usages` has a `UNIQUE(player_id, question_id)` constraint.
   * Unlocking AI hints on a question requires explicit confirmation (`confirmUnlock: true` on first use) and counts as **`1` AI-assisted question** regardless of follow-up hint messages on that same question.
   * Waiting-room party minigames (such as *Death by AI*) log AI turns with `channel = 'party_game'` and **must never** insert into `ai_hint_usages` or penalize the player's quest score.

6. **Admin Technical Rescue & Full Auditability:**
   * Support 4-layer disconnect recovery: cookie + `localStorage` dual persistence, 3-field self-recover, Admin 1-click reconnect QR, and **Admin Fresh Rescue Run** (`POST /api/admin/sessions/[sessionId]/rescue-player`) with pre-seeded `seededPoints` / `seededSolvedCount`, optional `excludedBoothIds`, custom `remainingMinutes` (e.g., `14`), optional link to supersede the broken player record, and mandatory audit reason.
   * Every Admin timer mutation, player pause/resume, rescue run, grade override, and prize claim **must** write an `audit_logs` record inside the operation.

7. **Dual Pluggable Module Boundaries & Dual-Role Staff Security:**
   * Mobile quiz formats live exclusively under `src/modules/questions/<type>/` (`schema.ts`, `evaluator.ts`, `<Name>QuestionView.tsx`) and register in `registry.ts` + `server-evaluators.ts`.
   * Waiting-room TV+phone party games live exclusively under `src/modules/party-games/<slug>/` (`schema.ts`, `engine.ts`, `TvView.tsx`, `PhoneView.tsx`) and register in the party-game registry — soft player-count recommendations only, **never** hard lockouts unless literally impossible (`0` players).
   * `ADMIN_PASSWORD` grants `role = 'admin'` (full `/admin/*` access). `BOOTH_PIN` grants `role = 'booth'` (restricted strictly to `/admin/verify` and 4-digit Player ID lookup/claim endpoints).

8. **Turso / libSQL Async Client Singleton:**
   * Always import `db` (and `tursoClient` for raw health pings) from `src/db/index.ts` (configured with `@libsql/client` + `drizzle-orm/libsql` and `globalThis` caching in dev) and keep `serverExternalPackages: ['@libsql/client']` in `next.config.ts`.
   * All Drizzle queries (`await db.select()...`, `await db.insert()...`, `await db.transaction(async (tx) => ...)`) are **asynchronous** — always `await` them, and always use `tx` (never top-level `db`) inside `db.transaction`.

---

## 3. UI, API & Git Conventions

* **Mobile-First Player UX:** Design `/`, `/play`, `/play/questions/[assignmentId]`, `/play/summary`, and `/play/party` primarily for `360px–430px` phone screens in bright indoor campus lighting. All interactive buttons/inputs must have touch height `>= 44px`, prevent double-submit during spotty 4G transitions, and provide **tap-to-pair / up-down button fallbacks** alongside drag gestures for `drag_match` and `drag_order` on iOS/Android Safari/Chrome.
* **Standardized API Envelope:** Every `/api/*` route returns `{ ok: true, data: ... }` or `{ ok: false, error: { code: "...", message: "...", retryAfterMs?: number } }`.
* **Parallel Track Discipline:** When working on a specific track from [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md#4-parallel-developer--agent-tracks--file-ownership-matrix), do not edit files owned by another active track without coordinating first.
* **Production Build & Verification Gate:** Always verify builds with `npm run build` and audit completed tasks against [docs/VERIFICATION_CHECKLIST.md](./docs/VERIFICATION_CHECKLIST.md) before claiming a task is done — live Open House sessions run on **Vercel + Turso** (never `npm run dev`).
