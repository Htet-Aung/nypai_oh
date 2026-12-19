# Progress & Handoff Log — Discovery Quest v2 (`nypai_oh`)

## 2026-12-19 — Well-Traveled Passport UI Redesign (Player Quest, Party Arena, and Room Projector)

### Completed scope
- Locked visual direction `vernacular-ephemera-well-traveled-passport` in `PRODUCT.md`, `DESIGN.md`, `.impeccable/config.json`, `.impeccable/design.json`, and `.impeccable/surfaces/src-app-play-page-tsx.md`.
- **Typography, tokens & chrome** (`src/app/layout.tsx`, `src/app/globals.css`, `src/components/player/PassportChrome.tsx`) — Added `Cinzel`, `Manrope`, and `JetBrains Mono`; burgundy (`#6b1426`) & gold foil (`#d4a843` / `#f2cf78`) palette; guilloché security-paper background (`.passport-paper-bg`), deep burgundy Room TV stage (`.passport-stage-bg`), reduced-motion stamp animation, and per-diploma tilted rubber stamps (`C43`, `C54`, `C35`, `C85`, `C36`, `C24`).
- **Participant quest & quiz surfaces** (`src/app/page.tsx`, `src/app/play/{layout,page}.tsx`, `src/app/play/questions/[assignmentId]/page.tsx`, `src/app/play/summary/page.tsx`, `src/components/player/{PreStartScreen,StickyTimerBar,BoothCard,ReturnPassCard,ExplainableScoreCard,AiHintDrawer}.tsx`, `src/components/ui/ConfirmDialog.tsx`, and all 5 quiz renderers under `src/modules/questions/`).
- **Waiting-Room Party Phone, Party TV, and Room Projector** (`src/components/party/{PartyPhoneShell,PartyTvShell}.tsx`, `src/modules/party-games/death-by-ai/{PhoneView,TvView}.tsx`, `src/components/admin/ProjectorDisplay.tsx`). Staff `/admin/*` ops console and `/admin/cards` A4 print layout left untouched.
- Landed in commit `d0a334d`.

### Verification evidence
- `npx.cmd tsx scripts/verify-scoring-examples.ts`: `9/9` PASS.
- `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build`: exit `0`, `0` warnings/errors; forbidden SDK/model/driver scan: `0` matches.
- Live UAT (`node --env-file=.env scripts/uat-local.mjs`) against built `next start -p 3100` on disposable seeded SQLite DB (`file:./data/passport-ui-live.db`, removed after checks, `GEMINI_API_KEY=""`): `10/10` PASS (`56` requests, `0` unexpected 5xx, slowest `183` ms).
- Live browser verification on `http://localhost:3100`: `0` console errors and `0` horizontal overflow across mobile (`390x844`: `/`, `/play` Pre-Start & Active Hub, `/play/questions/[assignmentId]`, `/play/summary`, `/play/party`) and desktop (`1440x900`: `/admin/login`, `/admin/projector`).

---

## 2026-12-18 - PR-06: Local concurrency load test harness (T-15, local half)

### Completed scope
- `scripts/load-test.mjs` - Added a zero-dependency Node 24 concurrency harness (`--players`, `--duration-seconds`, `--base-url`) that creates a fresh session, joins and starts N virtual players, polls `GET /api/state` every `2000ms +/- 300ms`, opens and submits booth assignments, runs a *Death by AI* round for a subset of players, and asserts N players created, 1 assignment per booth per player, zero secret leaks, and zero 5xx.

### Verification evidence
- `node --check scripts/load-test.mjs` exited `0`.
- 3 consecutive `--players 70 --duration-seconds 60` trials on disposable `file:./data/pr06-t1.db` (removed after checks) under built `next start -p 3100` (`GEMINI_API_KEY=""`):
  - Trial 1: `70/70` players, `2810` reqs (`42.8` req/s), `0` 5xx, `0` network errors, `/api/state` p50 `32` ms, p95 `237` ms, p99 `440` ms, max `754` ms, all invariants PASS.
  - Trial 2: `70/70` players, `2830` reqs (`43.0` req/s), `0` 5xx, `0` network errors, `/api/state` p50 `34` ms, p95 `200` ms, p99 `457` ms, max `918` ms, all invariants PASS.
  - Trial 3: `70/70` players, `2850` reqs (`43.2` req/s), `0` 5xx, `0` network errors, `/api/state` p50 `35` ms, p95 `188` ms, p99 `407` ms, max `926` ms, all invariants PASS.
  - 70-player `/api/state` p95 summary: low `188` ms, median `200` ms, high `237` ms (all `<= 1500` ms).
- Informational `--players 200 --duration-seconds 30` run: `200/200` players, `2356` reqs (`52.8` req/s), `0` 5xx, `0` network errors, `/api/state` p50 `824` ms, p95 `2098` ms, p99 `4576` ms, max `5920` ms, all invariants PASS (bound by single-process local SQLite contention). `T-15` remains open for the Vercel + Turso production concurrency test.

---

## 2026-12-18 - PR-05: Repeatable local no-key UAT script (T-15)

### Completed scope
- `scripts/uat-local.mjs` - Added a zero-dependency Node 24 UAT script that drives all 10 no-key end-to-end checks against a live server (`/api/health`, staff role boundary, 3-player `not_started` clue lock and zero secret leaks, `hardPlayCutoffAt` cap, 3 distinct variants per booth and varied booth orders, deterministic grading with 429 cooldown and `-120m` expiry, `open_text` `pending_review` -> flag -> admin override + audit, hint 409/503 zero-penalty gate, admin pause/resume/adjust + rescue-player + audit, and *Death by AI* full lifecycle with unchanged quest scores and hint counts).

### Verification evidence
- `node --check scripts/uat-local.mjs`, `npm.cmd run typecheck`, and `npm.cmd run lint` exited `0` with `0` warnings or errors.
- Two consecutive runs of `node --env-file=.env scripts/uat-local.mjs` on fresh seeded disposable DBs (`file:./data/pr05-run1.db` and `file:./data/pr05-run2.db`, removed after checks) under built `next start -p 3100` (`GEMINI_API_KEY=""`):
  - Run 1: `10/10` PASS, `56` requests, `0` unexpected 5xx, slowest request `125` ms (`<= 2000` ms), wall time `1467` ms (`<= 180` s).
  - Run 2: `10/10` PASS, `56` requests, `0` unexpected 5xx, slowest request `136` ms (`<= 2000` ms), wall time `1472` ms (`<= 180` s).

---

## 2026-12-18 - PR-04: Printable A4 volunteer join cards and logistics checklist (T-04)

### Completed scope
- `src/app/admin/(dashboard)/cards/page.tsx` and `src/components/admin/VolunteerCards.tsx` - Added `/admin/cards` to render printable 4-up A4 volunteer join cards from `GET /api/admin/sessions` with QR code, 6-character monospace join code, join URL (`NEXT_PUBLIC_APP_URL` -> override -> browser origin), return room, and return time.
- `src/components/admin/AdminNav.tsx` and `src/app/globals.css` - Added the **Join Cards** link in `AdminNav` with `print:hidden` header chrome and A4 2x2 `@media print` grid rules with cut guides.
- `docs/EVENT_DAY_LOGISTICS.md` and `docs/START_HERE.md` - Added the event-day confirmation checklist, marked `T-04` as `Template ready, logistics values pending`, and added `docs/EVENT_DAY_LOGISTICS.md` to the documentation map.

### Verification evidence
- `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` exited `0` with `0` warnings or errors. `/admin/cards` First Load JS is `112 kB`, below the `139 kB` ceiling (`/admin/projector` baseline).
- Live HTTP auth checks against `next start -p 3100` on disposable `file:./data/pr04-live.db` (removed after check): logged-out `GET /admin/cards` returned `307` to `/admin/login?next=%2Fadmin%2Fcards`, booth role returned `307` to `/admin/verify`, and admin role returned `200`.
- Headless Chrome CDP check on `/admin/cards` (logged in as admin) confirmed `SIT27A` join code, `/?code=SIT27A` join URL, `17` rendered SVGs (including QR codes), `0` console errors, and `/?code=SIT27A` pre-filled `join-code` to `SIT27A`.

---

## 2026-12-18 - PR-03: Draft 3-variant booth question pools and rubrics (T-03)

### Completed scope
- `src/db/seed.ts` - Added Variant C for all 6 placeholder SIT booths (`18` total questions, `3` variants and `3` distinct formats per booth), complete `open_text` rubrics with weights summing to `1.0`, and non-spoiler `aiHintContext` on every question.
- `docs/BOOTH_CONTENT_PACK.md` - Added the 18-question reference pack with booth variants, formats, rubric weights, reference facts, hint guidance, and swap procedure.
- `docs/START_HERE.md` - Marked `T-03` as `Draft ready, pending real booth details` and added `docs/BOOTH_CONTENT_PACK.md` to the documentation map.

### Verification evidence
- `npx.cmd tsx scripts/verify-scoring-examples.ts` exited `0` (9 of 9 PASS). `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` exited `0` with `0` warnings or errors.
- Disposable DB (`file:./data/pr03-live.db`, removed after check) `db:push` and double `db:seed` verified `18` unique questions (`3` per booth, `0` duplicates). `db:seed` 3-run median was `1171` ms (range `1152` to `1227` ms) against the `6db1466` baseline median of `1255` ms (range `1173` to `1256` ms), within the `2x` ceiling (`2510` ms).
- Live check against built `next start -p 3100` (`GEMINI_API_KEY=""`): `GET /api/admin/questions` returned `18` unique questions (`3` per booth); 3 players joined and started a fresh session (`PR03L2`), each received `6` assignments with `3` distinct variants per booth across all 6 booths and `3/3` distinct booth orders; an `open_text` submission returned `gradingStatus: pending_review`.
- 20 sequential `POST /api/sessions/join` calls (`0` errors) measured p95 `11.13` ms (p50 `9.56` ms, range `8.2` to `12.74` ms) against the `6db1466` baseline p95 of `12.45` ms (range `8.24` to `53.06` ms), within the `1.2x` ceiling (`14.94` ms).

---

## 2026-12-18 - PR-02: Scoring math, Responsible AI rationale, and verifier script (T-02)

### Completed scope
- `docs/RESPONSIBLE_AI_AND_SCORING.md` - Added a one-page lecturer brief locking `DEFAULT_SCORING_CONFIG` (`src/types/question.ts`) and `SEED_TIERS` (`src/db/seed.ts`), documenting `Q_i = round(M_i * q_i * H(h_i))`, depth bands, completion bonus, staggered-fair time bonus, admin rescue seeded points, waiting-room bonus default of `0`, worked examples (`#1042` full run = `694` pts, admin rescue = `654` pts), and the six Responsible AI pillars mapped to exact repo files.
- `scripts/verify-scoring-examples.ts` - Added a zero-dependency TypeScript verifier that imports `DEFAULT_SCORING_CONFIG`, `SEED_TIERS`, `src/lib/game/scoring-engine.ts`, and `src/lib/game/tier-engine.ts` and asserts all 9 groups of worked numbers and tier boundaries.
- `src/db/seed.ts` - Exported `SEED_TIERS: RewardTierDTO[]` behind a Windows-safe `isDirectRun` guard so the verifier imports the single source of truth without triggering a database seed, and added `scoringConfigJson: JSON.stringify(DEFAULT_SCORING_CONFIG)` to `SIT27A`'s `onConflictDoUpdate` block so re-seeding refreshes scoring weights idempotently.
- `docs/START_HERE.md` - Marked `T-02` `Done` and linked `docs/RESPONSIBLE_AI_AND_SCORING.md` in the documentation map.

### Verification evidence
- `npx.cmd tsx scripts/verify-scoring-examples.ts` exited `0` with 9 of 9 checks printing `PASS` and zero seed side effects.
- `npm.cmd run typecheck` exited `0`. `npm.cmd run lint` exited `0` with zero warnings or errors.
- Forbidden SDK, model, and driver scan and `TODO`/`FIXME` scan across `src/` and `scripts/` returned `0` matches.
- `npm.cmd run build` exited `0` with byte-identical route table and First Load JS on every route compared to the `main` (`c63af25`) baseline.
- `db:seed` second-run perf check on disposable SQLite (`5` runs each, `0` errors, identical row counts `booths=6`, `questions=12`, `reward_tiers=4`, `sessions=2`, `players=4`, `player_assignments=24`, `submissions=13`, `ai_hint_usages=7`, `ai_messages=4`, `audit_logs=2`): baseline on `main` median `1212` ms (range `1210` to `1410` ms), post-PR median `1187` ms (range `1139` to `1208` ms), no measurable regression, bound by `tsx` startup and local SQLite transaction I/O.
- Live check against built `next start -p 3100` on disposable `file:./data/pr02-live.db` (removed after check): double `db:seed` preserved identical row counts, mutating `SIT27A.scoring_config_json` and re-seeding reset it back to `DEFAULT_SCORING_CONFIG`, `/api/health` returned ok, `/admin/grading` returned HTTP `200`, `/api/admin/sessions` and `/api/admin/tiers` matched the documented tables, and `GET /api/admin/verify/lookup?playerCode=1042` returned `totalPoints = 694` (`questionPointsTotal = 556`, `completionBonus = 100`, `timeBonus = 38`, `solvedBeforeCutoffCount = 6`, `aiAssistedCluesCount = 2`) and `tier_1_gold`.

---

## 2026-12-18 — PR-01 Cleanup: Duplicate AI Timeout Helper and Comment Noise Removed

### Completed Scope
- `src/lib/ai/grading-service.ts` and `src/lib/ai/hint-service.ts` — Deleted the local `withTimeout` `Promise.race` wrapper and unwrapped both `ai.interactions.create` call sites. `@google/genai` already owns the timeout through the `{ timeout_ms: GRADING_TIMEOUT_MS }` and `{ timeout_ms: HINT_TIMEOUT_MS }` request option, so exactly one timeout mechanism remains per service. No runtime behavior change: grading still returns the `pending_review` fallback from its catch path, and hints still throw into the route's zero-penalty `503 AI_HINT_UNAVAILABLE` path.
- 16 TSX files under `src/app/**` and `src/components/**` — Removed 105 standalone section-label comments such as `{/* Filters */}`, `// Override Modal`, and `/* MODE 1: DRAFT PREVIEW */`. Kept the 4 comments that carry a non-obvious invariant: `// Ignore clipboard failure` (3 sites) and `// Refresh both detail and quest state so points & feedback stay in sync`.
- Closes resume-checklist item 2 (`comment-sicko` cleanup) in the entry below.

### Verification Evidence
- `npm.cmd run typecheck`: `0` errors. `npm.cmd run lint`: `0` warnings/errors.
- Forbidden SDK / model / driver scan and `TODO`/`FIXME` scan: `0` matches. `grep -rn withTimeout src`: `0` matches.
- `git diff -U0 -- src/app src/components`: 105 changed lines, all deletions, every one a comment line, `0` insertions.
- `npm.cmd run build`: exit `0`. Route table (54 rows) and every route's First Load JS byte-identical to the pre-edit baseline captured on `c63af25`.
- Live no-key check on a disposable DB (`file:./data/pr01-live.db`, since removed) with `GEMINI_API_KEY=""` under `next start -p 3100`: 12/12 PASS. Empty rather than the committed placeholder because `your-gemini-api-key-here` is non-empty, so `getGenAIClient()` returns a real client and would attempt a live network call instead of exercising the no-key branch. Results: `/api/health` ok; join returns `assignments: []` while `not_started`; start returns 6 assignments; public `/api/state` leaks none of the 8 secret keys; `open_text` submit returns `gradingStatus: pending_review` with `0` points, `ai_low_confidence`, and the facilitator-review feedback; hint without `confirmUnlock` returns `409 CONFIRMATION_REQUIRED`; hint with `confirmUnlock: true` returns `503 AI_HINT_UNAVAILABLE`; the player ends with `ai_hint_usages = 0` and `ai_messages(channel='hint') = 0`, so the failed AI call applied no penalty; the server log contains no error line.

---

## 2026-12-18 — Core v2 Platform Completed (Tracks B, D, E + Seams + Live Verification)

### Completed Scope
- **Shared Client & AI Primitives:**
  - `src/lib/ai/client.ts` — Singleton `@google/genai` client (`getGenAIClient`, `getGeminiModel`, `hasGeminiApiKey`) defaulting to `gemini-4-hydrogen`.
  - `src/lib/auth/player-client.ts` — Dual cookie + `X-Player-Token` `localStorage` persistence and `playerFetch` wrapper shared across all player & party UIs.
- **Track B — Mobile Player UI & 5 Touch-Friendly Quiz Renderers (`T-07`, `T-08`):**
  - `src/hooks/use-quest-state.ts` (`clockOffsetMs`, `250ms` local tick, `3s ± 300ms` jittered polling + `visibilitychange`).
  - `src/app/page.tsx` (`/`): Join (`?code=` pre-fill), Resume banner, 3-field Recovery drawer, `?recover=` magic QR auto-recovery.
  - `src/app/play/page.tsx` & `src/app/play/layout.tsx`: Pre-Start Ready Screen (clues hidden, 4-digit ID, Return Room, Start-Soon warnings, confirmation dialog) → Active Quest Hub (`StickyTimerBar`, no player pause button, shuffled `BoothCard` list, Early Finish).
  - `src/app/play/questions/[assignmentId]/page.tsx` & `src/modules/questions/registry.ts`: All 5 phone-friendly renderers (`open_text` w/ `localStorage` draft autosave, `short_text`, `mcq`, `drag_match` w/ drag + tap-to-pair, `drag_order` w/ drag + Up/Down buttons), `ExplainableScoreCard` + Flag modal, and mounted `<AiHintDrawer />`.
  - `src/app/play/summary/page.tsx`: Return Room banner, giant 4-digit ID pass with live server clock, full score breakdown, NYP course takeaways, and `/play/party` CTA.
- **Track D — Gemini Responsible AI Grader & Anti-Spoiler Hints (`T-09`, `T-10`):**
  - `src/lib/ai/{grading-service,hint-service,rate-limit}.ts`, `src/modules/questions/open-text/evaluator.ts`, `src/app/api/questions/[assignmentId]/hints/route.ts`, `src/components/player/AiHintDrawer.tsx`.
  - Structured rubric JSON via `@google/genai` `ai.interactions.create`, `<student_answer>` prompt-injection fence, Singlish/typo fairness, deterministic TypeScript rubric math, `10s` `pending_review` fallback, `409 CONFIRMATION_REQUIRED` first-unlock gate with zero-penalty rollback on AI error, and `scrubForbiddenAnswers` regex redaction.
- **Track E — Waiting-Room Party Arena & *Death by AI* (`T-13`):**
  - `src/lib/ai/party-judge.ts` (batch Gemini judging, `channel = 'party_game'`, zero quest penalty, deterministic fallback), `src/modules/party-games/` registry & *Death by AI* (`TvView`, `PhoneView`, 12 SIT scenarios), `src/hooks/use-party-state.ts`, `src/components/party/{PartyPhoneShell,PartyTvShell,PartyControlPanel}.tsx`, `/play/party`, `/admin/party`, `/api/party/{state,submit}`, and `/api/admin/party`.
- **Integration Seams & Polish Fixes:**
  - Wired `evaluateOpenText` into `src/modules/questions/server-evaluators.ts`.
  - Added `/admin/party` tab to `src/components/admin/AdminNav.tsx` and mounted `<PartyTvShell />` in `src/components/admin/ProjectorDisplay.tsx`.
  - Fixed `StickyTimerBar` scroll pinning in `src/app/play/layout.tsx` (`overflow-x-hidden` → `overflow-x-clip`).
  - Updated `src/db/seed.ts` so re-running `npm run db:seed` keeps `SIT27A`'s `returnByAt` / `hardPlayCutoffAt` active and fresh while staying idempotent.

### Verification Evidence
- `npm.cmd run typecheck`: `0` errors.
- `npm.cmd run lint`: `0` warnings/errors.
- Forbidden SDK/model/driver scan & `TODO`/`FIXME` scan: `0` matches.
- `npm.cmd run db:push` & double `npm.cmd run db:seed`: idempotent PASS.
- `npm.cmd run build` (`next build`): exit `0` (all 15 static pages & 34 API routes).
- Live production server (`next start -p 3100`) HTTP & security suite: PASS (`/api/health`, 3-player staggered join/start, `not_started` clue lock, `runEndsAt <= hardPlayCutoffAt`, anti-copying 3 distinct orders/variants, zero secret leaks, prompt-injection `0` pts + player flag + Admin override, `409` hint gate + zero-penalty rollback, *Death by AI* 2-player launch/submit/batch-judge/projector/end with zero hint penalty).
- Unit check: `scrubForbiddenAnswers` redacted `CLOUD27` case-insensitively.
- Live mobile browser check (`390×844` on `http://localhost:3100`): PASS across `/`, `/play` (Pre-Start → Start confirmation → Active Quest Hub with sticky timer verified at `y = 0` after `300px` scroll), `/play/questions/[assignmentId]`, `/play/summary`, and `/play/party` with zero console errors and zero horizontal overflow.

### Next-Session Resume Checklist
1. **Live Gemini Key:** Local `.env` currently holds a 24-character placeholder `GEMINI_API_KEY`. Paste a real `AIza...` key into `.env` and run a quick live smoke test of `open_text` grading, anti-spoiler hints, and *Death by AI* batch judging on `gemini-4-hydrogen`.
2. **Optional Code Cleanup (`comment-sicko` notes):** Deduplicate the `withTimeout` helper in `grading-service.ts` / `hint-service.ts` (SDK already accepts `{ timeout_ms }`) and trim JSX section banner comments.
3. **Remaining Open Tasks:**
   - `T-01` + `T-14`: Design and implement 1–2 extra waiting-room party games under `src/modules/party-games/`.
   - `T-02`: Write the 1-page Scoring Math & 6 Responsible AI Pillars rationale doc for lecturer review.
   - `T-03` + `T-04`: Populate final SIT booth details/rubrics and prepare printable outside-volunteer QR + 6-char code cards.
   - `T-15` + `T-16`: Live Gemini red-team + `70–200` concurrency load test, then Vercel + Turso production deployment.
