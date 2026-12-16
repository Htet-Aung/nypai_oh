# Technical Verification & Contract Audit Checklist (`nypai_oh` v2)

This file is the **Technical Definition of Done** for every task (`T-01`–`T-16`) in **[START_HERE.md §5](./START_HERE.md#5-remaining-tasks--team-claim-board)**.

> **Rule:** Never mark a task `Done` in `docs/START_HERE.md` (or assume a teammate's feature is complete) until every box in the **Universal Tech Gate** AND the task's specific checklist passes with real observed output — no missing API routes, no hardcoded mock arrays, and no skipped checks.

---

## 1. How to Use This File (+ "Audit My Work" AI Prompt)

1. Finish implementing or reviewing a task (`T-01`–`T-16`).
2. Paste the prompt below into your AI coding agent (Antigravity, Claude Code, Cursor, Windsurf, Copilot) — it forces the agent to check every API route, DB write, UI connection, security rule, and build command against this file and [TSD.md](./TSD.md):

```text
Read docs/VERIFICATION_CHECKLIST.md, docs/TSD.md, and AGENTS.md.
Audit my implementation for Task [T-XX, e.g., T-06 / T-08 / T-11] strictly against:
1. Every item in the Universal Tech Gate (§2).
2. Every API/page contract owned by this task in §3.
3. Every checkbox for this task in §4.
Check actual files in src/, verify real DB/API wiring (flag any hardcoded mock data, TODOs, missing Zod validation, missing audit_logs, or secretConfig leaks), and run the verification commands in §5.
List every PASS and every GAP with exact file paths and line numbers. Do NOT claim Done until every gap is fixed.
```

---

## 2. Universal Tech Gate (Mandatory for ALL Code Tasks `T-05`–`T-14`)

- [ ] **TypeScript Check:** `npm run typecheck` (`tsc --noEmit`) exits with `0` errors.
- [ ] **Lint Check:** `npm run lint` exits with `0` errors.
- [ ] **Production Build:** `npm run build` (`next build`) succeeds cleanly (required for Vercel deployment).
- [ ] **Zero Forbidden SDKs / Models / Packages:**
  - Zero imports of `@google/generative-ai` or calls to `getGenerativeModel()`.
  - Zero occurrences of `gemini-1.5`, `gemini-2.0`, or `gemini-2.5`.
  - Zero imports of `better-sqlite3`, Prisma, Redux, Supabase, or Firebase.
- [ ] **Async Drizzle Discipline:** Every `db.select`, `db.insert`, `db.update`, and `db.delete` is `await`ed, and inside `db.transaction(async (tx) => ...)` only `tx` (never top-level `db`) is used.
- [ ] **API Envelope & Zod Validation:** Every route under `src/app/api/**/route.ts` validates inputs with `zod` and returns `{ ok: true, data: ... }` or `{ ok: false, error: { code, message, retryAfterMs? } }`.
- [ ] **Zero Mock Data or Stubbed Handlers:** No hardcoded placeholder arrays replacing real DB queries, and no `TODO` / `501 Not Implemented` stubs on claimed endpoints or pages.
- [ ] **Column-Level Secret Isolation:** Public endpoints (`/api/state`, `/api/questions/[assignmentId]`, `/api/party/state`, `/api/sessions/*`) NEVER return `secretConfigJson`, `boothReferenceFacts`, `rubricCriteria`, `acceptedAnswers`, `correctOptionId`, `correctPairs`, `correctOrder`, or `aiHintContext`.

---

## 3. Master API & Page Route Contract Audit Table

Use this table to confirm that **both the backend route and frontend caller actually exist** and match [TSD.md §7](./TSD.md#7-complete-v2-rest-api-contracts):

### 3.1 Participant & Party APIs + Pages

| Route / Endpoint | Method(s) | Auth | Owner | Required Contract Check |
| :--- | :--- | :--- | :--- | :--- |
| `/` (`src/app/page.tsx`) | Page | Public | `T-07`/`T-08` | Join (`joinCode` + `nickname`), Resume banner, 3-field Recover drawer, `?recover=` magic token |
| `/play` (`src/app/play/page.tsx`) | Page | Player | `T-07`/`T-08` | Switches cleanly: Pre-Start Ready Screen (`not_started`, clues hidden) vs. Quest Hub (`running`/`paused`) |
| `/play/questions/[assignmentId]` | Page | Player | `T-08` | Renders booth clue, `<QuestionRenderer />` (all 5 types), Explainable Score + Flag, `<AiHintDrawer />` |
| `/play/summary` | Page | Player | `T-07`/`T-08` | Return Room banner, 4-digit ID, live server clock, total points breakdown, course takeaways, `/play/party` CTA |
| `/play/party` | Page | Player | `T-13` | Live waiting-room game controller (`usePartyState` 2s polling) |
| `/api/health` | `GET` | Public | Baseline | Returns `{ ok: true, data: { status: "ok" } }` after Turso ping |
| `/api/sessions/join` | `POST` | Public | `T-06` | Deals 1 variant/booth (`player_assignments`), sets `runStatus = 'not_started'`, cookie + `authToken` |
| `/api/sessions/recover` | `POST` | Public | `T-06` | Supports `{ joinCode, playerCode, nickname }` AND `{ recoverToken }`; rejects `superseded` |
| `/api/sessions/start` | `POST` | Player | `T-06` | Locks `runStartedAt = now`, `runEndsAt = min(now + duration, hardPlayCutoffAt)` |
| `/api/sessions/finish` | `POST` | Player | `T-06` | Marks `finishedAt = now`, `runStatus = 'ended'`, `inWaitingRoom = true` |
| `/api/sessions/logout` | `POST` | Public | `T-06` | Clears player cookie |
| `/api/state` | `GET` | Player | `T-06` | Returns `serverNow`; hides `assignments`/`clues` while `not_started`; lazy-expires past `runEndsAt` |
| `/api/questions/[assignmentId]` | `GET` | Player | `T-06` | Rejects `not_started`; returns sanitized `publicConfig`, previous attempt & `explainableFeedback` |
| `/api/questions/[assignmentId]/submit` | `POST` | Player | `T-06`/`T-09` | Enforces `runStatus === 'running'`, `now <= runEndsAt`, not redeemed, cooldowns; runs evaluator + `scoring-engine.ts` |
| `/api/questions/[assignmentId]/flag` | `POST` | Player | `T-06` | Sets `flagStatus = 'player_flagged'` + `playerFlagReason` |
| `/api/questions/[assignmentId]/hints` | `GET`, `POST` | Player | `T-10` | `409 CONFIRMATION_REQUIRED` on first use; `UNIQUE(player_id, question_id)`; exact-answer scrubber |
| `/api/party/state` | `GET` | Player | `T-13` | Marks `inWaitingRoom = true`, returns active game/round + player entry |
| `/api/party/submit` | `POST` | Player | `T-13` | Validates round phase (`submitting` / `voting`), writes `party_entries` |

### 3.2 Staff, Admin Rescue, Grading, CMS & Party APIs + Pages

| Route / Endpoint | Method(s) | Auth Role | Owner | Required Contract Check |
| :--- | :--- | :--- | :--- | :--- |
| `/admin/login` | Page | Public | Baseline | Accepts `ADMIN_PASSWORD` or `BOOTH_PIN` |
| `/admin/projector` | Page | `admin` | `T-12`/`T-13` | Default Room TV (QR, join code, cutoff countdown, counts) <-> `<PartyTvShell />` when party game active |
| `/admin/verify` | Page | `admin \| booth` | `T-12` | 4-digit ID lookup showing total points, solved count, tier, Claim (`admin\|booth`) & Undo (`admin` only) |
| `/admin` | Page | `admin` | `T-11` | Room cutoff controls + Live Players table + Pause/Resume/Adjust + 1-click Reconnect QR + Fresh Rescue Run modal |
| `/admin/config` | Page | `admin` | `T-12` | Booths + Multi-Variant Question Pools + `open_text` Rubric editor (`boothReferenceFacts`, weighted criteria) |
| `/admin/grading` | Page | `admin` | `T-12` | `scoringConfigJson` editor, `reward_tiers` editor, Flagged/Pending AI Grades Human-in-the-Loop override queue |
| `/admin/party` | Page | `admin` | `T-13` | Waiting headcount, soft recommended player-count labels (no hard lockouts), launch/advance/end game |
| `/admin/logs` | Page | `admin` | `T-12` | Participants, Submissions (w/ rubric & audit), AI Messages, Staff Audit Logs + CSV/JSON exports |
| `/api/admin/sessions` & `/[sessionId]` | `GET`,`POST`,`PATCH`,`DELETE` | `admin` | `T-11` | Manages `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`, `scoringConfigJson` |
| `/api/admin/sessions/[sessionId]/projector` | `GET` | `admin` | `T-11`/`T-13` | Returns TV state + counts (`notStarted`, `running`, `inWaitingRoom`) + `activePartyGame` |
| `/api/admin/sessions/[sessionId]/players` | `GET` | `admin` | `T-11` | Returns live player list with remaining ms, `runStatus`, score, rescue flags |
| `/api/admin/sessions/[sessionId]/rescue-player` | `POST` | `admin` | `T-11` | Creates fresh `running` player w/ custom `remainingMinutes`, `seededPoints`, `seededSolvedCount`, `excludedBoothIds`, optional `supersedePlayerId`, QR URL, `audit_logs` |
| `/api/admin/players/[playerId]/timer` | `PATCH` | `admin` | `T-11` | `pause`, `resume`, `adjust` (`deltaMinutes`); writes `audit_logs` |
| `/api/admin/players/[playerId]/reconnect-token` | `POST` | `admin` | `T-11` | Generates magic `?recover=` token & QR URL; writes `audit_logs` |
| `/api/admin/booths/**` & `/api/admin/questions/**` | `GET`,`POST`,`PATCH`,`DELETE` | `admin` | `T-12` | Validates `publicConfig` + `secretConfig` against module Zod schemas before saving |
| `/api/admin/grading` & `/[submissionId]/override` | `GET`, `POST` | `admin` | `T-12` | Lists flagged/pending submissions; overrides points + writes `audit_logs` |
| `/api/admin/tiers` | `GET`, `PUT` | `admin` | `T-12` | Validates & replaces `reward_tiers` |
| `/api/admin/party` | `GET`, `POST` | `admin` | `T-13` | `start`, `advance` (triggers Gemini batch judge), `end` |
| `/api/admin/verify/lookup` & `/redeem` | `GET`, `POST` | `admin \| booth` | `T-12` | `claim` allowed for both; `undo` strictly `admin` only; writes `audit_logs` |
| `/api/admin/logs`, `/export`, `/backup` | `GET` | `admin` | `T-12` | UTF-8 BOM CSV export + full JSON DB snapshot |

---

## 4. Per-Task Binary Acceptance Checklists (`T-01`–`T-16`)

### Ideation, Content & Logistics (`T-01`–`T-04`)
- [ ] **`T-01` (Waiting-Room Games):** Documented 2–3 non-slop party games with round loop, TV display, phone input, soft player count range, and confirmation that each works over `2s` serverless polling (no WebSocket twitch gameplay).
- [ ] **`T-02` (Scoring Math & RAI Rationale):** Finalized `scoringConfigJson` defaults, points → prize rule (`reward_tiers`), waiting-room bonus decision, and a written 1-page explanation of formulas + 6 Responsible AI guardrails ready for lecturer review.
- [ ] **`T-03` (Booth Pools & Rubrics):** Prepared 2–3 distinct question variants per booth (`open_text` includes `boothReferenceFacts`, weighted criteria, and `genericExampleWarning`), plus `aiHintContext` containing guidance without raw secret answers.
- [ ] **`T-04` (Room Logistics & Volunteer Cards):** Confirmed `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`, and prepared outside volunteer QR + 6-char join code cards.

### Phase 1 Foundation (`T-05`)
- [ ] `src/db/schema.ts` defines all 13 v2 tables (`sessions`, `booths`, `questions`, `rewardTiers`, `players`, `playerAssignments`, `submissions`, `aiHintUsages`, `aiMessages`, `partyGames`, `partyRounds`, `partyEntries`, `auditLogs`).
- [ ] `src/types/api.ts`, `src/types/question.ts`, and `src/types/party-game.ts` export all v2 DTOs and Zod config schemas.
- [ ] `src/lib/game/timer-engine.ts`, `scoring-engine.ts`, `assignment-dealer.ts`, `text-normalize.ts`, and `tier-engine.ts` are pure, deterministic TypeScript with zero LLM calls.
- [ ] `npm run db:push` succeeds cleanly and running `npm run db:seed` **twice in a row** succeeds idempotently with zero duplicate rows.

### Track A: Quest Backend & Recovery (`T-06`)
- [ ] Dual-layer player auth reads `dq_player_token` cookie and falls back to `X-Player-Token` header.
- [ ] `GET /api/state` returns `assignments: []` / `clues: []` while `player.runStatus === 'not_started'`.
- [ ] `POST /api/sessions/start` caps `runEndsAt = min(now + playerDurationMinutes * 60_000, hardPlayCutoffAt)` and returns `403 PLAY_CUTOFF_PASSED` if already past `hardPlayCutoffAt`.
- [ ] `POST /api/questions/[assignmentId]/submit` rejects `TIME_EXPIRED`, `RUN_PAUSED`, `RUN_ENDED`, and `ALREADY_REDEEMED`, and enforces wrong-attempt cooldowns.
- [ ] Deterministic evaluators for `short_text`, `mcq`, `drag_match`, and `drag_order` are registered in `src/modules/questions/server-evaluators.ts`.

### Track B: Mobile Player UI (`T-07` & `T-08`)
- [ ] Every player page (`/`, `/play`, `/play/questions/[assignmentId]`, `/play/summary`) uses live API data (zero hardcoded mock clues/scores).
- [ ] `useQuestState()` computes `clockOffsetMs = serverNow - Date.now()`, ticks locally every `250ms`, and polls with jitter (`3000ms ± 300ms`) + `visibilitychange`.
- [ ] Pre-Start Ready Screen hides all questions, shows `returnRoomLocation` + `returnByAt`, renders amber/capped **Start-Soon** warning when approaching/past `latestFullRunStartAt`, and confirms before tapping **Start**.
- [ ] Active Quest Hub has **no player pause button**; clearly displays `"PAUSED BY ADMIN"` if paused remotely.
- [ ] All 5 quiz views work at `360px` width with `>= 44px` tap targets and zero horizontal overflow (`open_text` autosaves draft in `localStorage`; `drag_match` has tap-to-pair fallback; `drag_order` has Up/Down arrow buttons).
- [ ] `open_text` result displays **"Why I got this score"** (criteria, evidence quotes, arithmetic) and a working **"Flag for Facilitator"** button calling `POST /api/questions/[assignmentId]/flag`.

### Track D: Gemini Responsible AI (`T-09` & `T-10`)
- [ ] Uses `@google/genai` `ai.interactions.create(...)` with `process.env.GEMINI_MODEL || "gemini-4-hydrogen"` and passes `system_instruction` + `generation_config` on every turn.
- [ ] `grading-service.ts` uses `response_format` JSON schema, wraps student text in `<student_answer>...</student_answer>`, instructs Singlish/typo fairness, never lets Gemini compute final quest points, logs `gradingAuditJson`, and degrades gracefully to `gradingStatus: 'pending_review'` on timeout (`10s`).
- [ ] `hint-service.ts` scrubs exact secret strings (`>= 3` chars) from AI replies; `/hints` enforces `409 CONFIRMATION_REQUIRED` on first unlock, `UNIQUE(player_id, question_id)`, and rolls back first-use `ai_hint_usages` row if Gemini fails completely.
- [ ] `<AiHintDrawer />` shows the confirmation warning modal before first unlock and displays remaining message count per question.

### Track C: Admin v2, Rescue & CMS (`T-11` & `T-12`)
- [ ] Every `/api/admin/**` route checks `requireStaffRole` and `src/middleware.ts` confines `booth` role strictly to `/admin/verify` and verification APIs.
- [ ] Admin can edit `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`, and `scoringConfigJson`.
- [ ] Live Players table supports **Pause**, **Resume**, **Adjust (`+5m`/custom)**, **1-Click Reconnect QR**, and **Provision Fresh Rescue Run** (`seededPoints`, `seededSolvedCount`, `excludedBoothIds`, custom `remainingMinutes` e.g. `14`, optional `supersedePlayerId`, mandatory `reason`, instant scannable QR).
- [ ] Every timer mutation, rescue run, grade override, and prize claim writes an `audit_logs` record inside the operation.
- [ ] `/admin/config` manages Booths + Multi-Variant Question Pools + `open_text` Rubrics; `/admin/grading` lets Admins inspect flagged/pending answers and override points; `/admin/projector` mounts Track E's TV component whenever a party game is active.

### Track E: Waiting-Room Party Games (`T-13` & `T-14`)
- [ ] Facilitator can launch/advance/end *Death by AI* from `/admin/party` with **no hard player-count lockout** (only soft recommended range badges).
- [ ] TV view (`/admin/projector`) and phone controller (`/play/party`) sync cleanly over `2s` polling through `prompting` → `submitting` → `judging` → `reveal` → `voting` → `results`.
- [ ] `party-judge.ts` evaluates a round's submissions in batch via `@google/genai`, logs `channel = 'party_game'`, and **never** writes to `ai_hint_usages` or lowers any player's quest score.

### QA & Production (`T-15` & `T-16`)
- [ ] All checks in [IMPLEMENTATION_PLAN.md §6](./IMPLEMENTATION_PLAN.md#6-pre-event-definition-of-done--verification-checklist) executed and passed after final code edits.
- [ ] Vercel deployment connected to production Turso DB; `GET /api/health` returns `{ ok: true, data: { status: "ok" } }` over HTTPS.

---

## 5. Quick Local Verification Commands (Windows PowerShell)

Run these commands after completing any code task (use `npm.cmd` if PowerShell execution policy blocks `npm.ps1`):

```powershell
# 1. Static checks & production build (ALL must exit 0)
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build

# 2. Verify DB schema & idempotent seed (run seed twice!)
npm.cmd run db:push
npm.cmd run db:seed
npm.cmd run db:seed

# 3. Scan src/ for forbidden SDKs, models, or SQLite drivers (expected: 0 matches!)
Select-String -Path (Get-ChildItem src -Recurse -File).FullName -Pattern "@google/generative-ai|getGenerativeModel|gemini-1\.5|gemini-2\.0|gemini-2\.5|better-sqlite3"

# 4. Scan src/ for leftover TODO/FIXME stubs
Select-String -Path (Get-ChildItem src -Recurse -File).FullName -Pattern "TODO|FIXME|Not Implemented"
```
