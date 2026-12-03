# AGENTS.md — AI Coding Agent Instructions (`nypai_oh`)

Welcome! This repository houses **Discovery Quest**, the interactive mobile-first Cluedo/scavenger hunt web application for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**, built by the **NYP AI** team.

Before generating, refactoring, or planning any code, **read the canonical specs in `docs/`**:

1. **[docs/PRD.md](./docs/PRD.md)** — Event schedule (`45m` sessions), user journeys, all 6 SIT courses (`C43`, `C54`, `C35`, `C85`, `C36`, `C24`), AI hint cap logic, 4-digit Player ID verification, and scope rules.
2. **[docs/TSD.md](./docs/TSD.md)** — Locked-in tech stack, exact folder layout, Drizzle + Turso (`@libsql/client`) schema, auth/role matrix (`player`, `booth`, `admin`), REST API contracts, `@google/genai` code patterns, and pluggable mini-game contracts.
3. **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)** — Phased build order, parallel developer/agent file-ownership matrix, seed blueprint, and verification checklist.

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

## 2. Seven Non-Negotiable Architectural Invariants

1. **Server-Authoritative Time Only:**
   * All timestamps in SQLite are Unix epoch milliseconds (`integer`).
   * Every submission check **must** compare server `Date.now() <= session.endsAt` while `session.status === 'active'`.
   * Client countdown timers **must** compute `clockOffsetMs = serverNow - Date.now()` from `GET /api/state` so skewed phone clocks never break the timer.

2. **Column-Level Secret Isolation (Zero DevTools Cheating):**
   * `clues.secretConfigJson` (accepted answers, correct MCQ option IDs, booth PINs, grading rubrics) and `clues.aiHintContext` are **server-only**.
   * **Never** pass raw `clues` table rows directly to client components or public `/api/state` / `/api/clues/[clueId]` responses — always map through explicit public DTO sanitizers.

3. **Per-Clue AI Hint Accounting (Not Per-Message):**
   * `ai_hint_usages` has a `UNIQUE(player_id, clue_id)` constraint.
   * Unlocking AI hints on a clue requires explicit confirmation (`confirmUnlock: true` on first use) and counts as **`1` AI-assisted clue** regardless of follow-up hint messages on that same clue.
   * Mandatory AI interactions inside course mini-games (e.g., `C43` *"Death by AI"* `ai_scenario` module) use `channel = 'scenario'` and **must never** insert into `ai_hint_usages` or penalize the player's prize tier.

4. **Deterministic Scoring & Anti-Injection Defense:**
   * Prize tier calculation (`src/lib/game/tier-engine.ts`) is 100% deterministic backend TypeScript evaluated against `reward_tiers`.
   * Never allow an LLM prompt to directly mutate player scores or grant reward tiers.
   * In `hint-service.ts`, pass `system_instruction` and `generation_config` on **every** `ai.interactions.create()` call (they are interaction-scoped in `@google/genai >= 3.0`), and scrub exact secret answers (`>= 3` chars) from AI hint replies before returning them.

5. **Pluggable Clue / Mini-Game Boundary (`src/modules/clues/`):**
   * Course mini-games live exclusively under `src/modules/clues/<type>/` (`schema.ts`, `evaluator.ts`, `<Name>ClueView.tsx`) and register in `registry.ts` + `server-evaluators.ts`.
   * Adding or modifying a course mini-game **must not** require editing session lifecycle, timer, auth, or booth verification code.

6. **Dual-Role Staff Security (`admin` vs. `booth`):**
   * `ADMIN_PASSWORD` grants `role = 'admin'` (full `/admin/*` access).
   * `BOOTH_PIN` grants `role = 'booth'` (restricted strictly to `/admin/verify` and 4-digit Player ID lookup/claim endpoints so Lucky Draw helpers cannot accidentally end a live session or edit clues).

7. **Turso / libSQL Async Client Singleton:**
   * Always import `db` (and `tursoClient` for raw health pings) from `src/db/index.ts` (configured with `@libsql/client` + `drizzle-orm/libsql` and `globalThis` caching in dev) and keep `serverExternalPackages: ['@libsql/client']` in `next.config.ts`.
   * All Drizzle queries (`await db.select()...`, `await db.insert()...`, `await db.transaction(async (tx) => ...)`) are **asynchronous** — always `await` them, and always use `tx` (never top-level `db`) inside `db.transaction`.

---

## 3. UI, API & Git Conventions

* **Mobile-First Player UX:** Design `/`, `/play`, `/play/clues/[clueId]`, and `/play/summary` primarily for `360px–430px` phone screens in bright indoor campus lighting. All interactive buttons/inputs must have touch height `>= 44px` and prevent double-submit during spotty 4G transitions.
* **Standardized API Envelope:** Every `/api/*` route returns `{ ok: true, data: ... }` or `{ ok: false, error: { code: "...", message: "...", retryAfterMs?: number } }`.
* **Parallel Track Discipline:** When working on a specific track from [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md#4-parallel-developer--agent-tracks--file-ownership-matrix), do not edit files owned by another active track without coordinating first.
* **Production Build & Vercel Deployment:** Always verify builds with `npm run build` — live Open House sessions run on **Vercel + Turso** (never `npm run dev`).
