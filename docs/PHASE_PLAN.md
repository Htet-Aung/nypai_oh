# Remaining work phase plan

Goal: finish the remaining Discovery Quest work that does not need a Gemini API key, Vercel or Turso credentials, or the extra party games owned by other team members. The scope covers cleanup, T-02, T-03 draft content, T-04 printable join cards, and the local half of T-15.

Out of scope: T-01 and T-14 extra party games (owned by other members), live Gemini smoke tests and AI red-teaming (need a real key), T-16 deployment (needs accounts, a key, and final content), and the final booth content and logistics values (need lecturer and organizer input).

## Landing order and dependency graph

Six PRs land in order. Each PR is one change with its own evidence.

| PR | Task | Branch | Depends on | Review gate |
| :--- | :--- | :--- | :--- | :--- |
| PR-01 | Cleanup | `chore/ai-timeout-and-comment-cleanup` | none | none |
| PR-02 | T-02 | `docs/scoring-and-rai-rationale` | none in code | none |
| PR-03 | T-03 draft | `content/booth-pools-draft` | PR-02 | operator content review |
| PR-04 | T-04 cards | `feat/admin-volunteer-join-cards` | PR-01 | operator review before merge |
| PR-05 | T-15 UAT | `test/local-uat-script` | PR-01 to PR-04 | none |
| PR-06 | T-15 load | `test/local-load-harness` | PR-05 | none |

PR-01 and PR-02 are independent and branch from `main`. PR-03 waits for PR-02 because both edit `src/db/seed.ts`. PR-04 waits for PR-01 because the comment pass touches TSX files. PR-05 and PR-06 run against the merged result of the earlier PRs.

Files each PR may touch:

| PR | Files |
| :--- | :--- |
| PR-01 | `src/lib/ai/grading-service.ts`, `src/lib/ai/hint-service.ts`, comment-only edits in `src/components/**/*.tsx` and `src/app/**/*.tsx`, `docs/PROGRESS_LOG.md`, `docs/START_HERE.md`, `docs/PHASE_PLAN.md` |
| PR-02 | new `docs/RESPONSIBLE_AI_AND_SCORING.md`, new `scripts/verify-scoring-examples.ts`, `src/types/question.ts`, `src/db/seed.ts`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md` |
| PR-03 | `src/db/seed.ts`, new `docs/BOOTH_CONTENT_PACK.md`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md` |
| PR-04 | new `src/app/admin/(dashboard)/cards/page.tsx`, new `src/components/admin/VolunteerCards.tsx`, `src/components/admin/AdminNav.tsx`, `src/app/globals.css`, new `docs/EVENT_DAY_LOGISTICS.md`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md` |
| PR-05 | new `scripts/uat-local.mjs`, `docs/PROGRESS_LOG.md` |
| PR-06 | new `scripts/load-test.mjs`, `docs/PROGRESS_LOG.md` |

## Rules for every PR

- [ ] Start from current `main` and capture the perf baseline before editing any file.
- [ ] Run the Universal Tech Gate from `docs/VERIFICATION_CHECKLIST.md` §2: `npm run typecheck`, `npm run lint`, `npm run build`, the forbidden SDK and model scan, and the `TODO`/`FIXME` scan. Use `npm.cmd` if PowerShell blocks `npm.ps1`.
- [ ] Do not edit files outside the PR file list without updating this plan first.
- [ ] Update the task row in `docs/START_HERE.md` and add the evidence summary to `docs/PROGRESS_LOG.md` in the same PR.
- [ ] Mark a task `Done` only when its boxes in `docs/VERIFICATION_CHECKLIST.md` pass. Mark tasks with pending external input as `Draft ready` or `Template ready`.
- [ ] Do not commit until the narrating comments, unsupported guards, and unrelated edits from the diff are gone.

---

## PR-01 Remove duplicate AI timeout helpers and comment noise

### Why

Goal: delete the duplicated timeout wrapper in the two AI services and the comments that repeat the code, so later PRs edit a smaller base.

- [x] **Depends on.** Nothing. Branch from `main`.
- [x] **Files.** `src/lib/ai/grading-service.ts`, `src/lib/ai/hint-service.ts`, `docs/PROGRESS_LOG.md`, `docs/START_HERE.md`, `docs/PHASE_PLAN.md`, and comment-only deletions in `src/components/**/*.tsx` and `src/app/**/*.tsx`.
- [x] **Change.** Remove the local `withTimeout` helper and its wrapper calls in both AI services. Both files already pass `{ timeout_ms: ... }` on `ai.interactions.create`, so the SDK owns the timeout. Keep the existing catch paths that return the `pending_review` fallback in grading and throw `AI_UNAVAILABLE` in hints. Run a `comment-sicko` pass over the two AI services and the TSX files. Delete section labels such as `{/* Filters */}` and `// Override Modal`, and keep comments that explain a non-obvious invariant. No runtime behavior changes.
- [x] **Result.** One timeout mechanism per AI service. The TSX diff contains comment deletions only.
- [x] **Unit check.** `npm run typecheck`, `npm run lint`, and `npm run build` exit 0. The forbidden SDK scan returns 0 matches. `git diff` for `src/components` and `src/app` contains only comment lines.
- [x] **Live check.** Build and start `npm run start -- -p 3100` against the seeded local DB with the placeholder `GEMINI_API_KEY`. Pass when `GET /api/health` returns ok, an `open_text` submission returns a `pending_review` fallback result, a hint request without `confirmUnlock` returns 409 `CONFIRMATION_REQUIRED`, a hint request with `confirmUnlock: true` returns the `AI_UNAVAILABLE` error envelope, the `ai_hint_usages` count stays unchanged, and the server log has no unhandled error.
- [x] **Perf check.** Metric is the `next build` route list and First Load JS per route. Probe is the `npm run build` output captured on `main` before the edit and after the edit. Fails if the route list changes or any route First Load JS grows.

---

## PR-02 Finalize scoring math and the Responsible AI rationale (T-02)

### Why

Goal: give the lecturer one page that explains the scoring formulas and the six Responsible AI pillars, with every worked number checked against `src/lib/game/scoring-engine.ts`.

- [x] **Depends on.** Nothing in code. Land before PR-03 because both edit `src/db/seed.ts`.
- [x] **Files.** New `docs/RESPONSIBLE_AI_AND_SCORING.md`, new `scripts/verify-scoring-examples.ts`, `src/types/question.ts`, `src/db/seed.ts`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md`.
- [x] **Change.** Lock the defaults in `DEFAULT_SCORING_CONFIG` and the tier thresholds in `SEED_TIERS`. Write `docs/RESPONSIBLE_AI_AND_SCORING.md` as a one-page lecturer brief. It covers the formula `Q_i = round(M_i * q_i * H(h_i))`, the depth bands, the hint multiplier, the completion bonus, the staggered-fair time bonus, admin rescue seeded points, the waiting-room bonus default of 0, the points to prize tier table from `src/db/seed.ts`, and the six Responsible AI pillars mapped to the files that implement them. Add worked examples for a generic answer, a specific answer, an in-depth answer, and one answer with a hint. Add `scripts/verify-scoring-examples.ts`, which imports the scoring engine functions and asserts every worked number in the doc. If the default weights or tier thresholds change, update `DEFAULT_SCORING_CONFIG` and `SEED_TIERS`, and update the `SIT27A` `onConflictDoUpdate` in `src/db/seed.ts` so a re-seed also refreshes `scoringConfigJson` for an existing local DB.
- [x] **Result.** A lecturer brief whose numbers a script rechecks, one set of scoring defaults in seed and types, and T-02 marked `Done`.
- [x] **Unit check.** `npx tsx scripts/verify-scoring-examples.ts` prints PASS for every worked example and exits 0. Universal Tech Gate passes.
- [x] **Live check.** On a fresh DB (`npm run db:push`, `npm run db:seed`), log in as admin. Pass when `/admin/grading` shows scoring config values and tier thresholds that match the doc table, `GET /api/admin/verify/lookup?playerCode=1042` returns a total that matches the worked total in the doc, and a second `npm run db:seed` exits 0 with the same row counts.
- [x] **Perf check.** Metric is `npm run db:seed` wall time and `next build` First Load JS per route. Baseline is measured on `main` before the PR. Fails if the second seed run takes more than 25% longer than baseline or any route First Load JS grows.

---

## PR-03 Draft 3-variant booth question pools and rubrics (T-03)

### Why

Goal: give every seeded booth 3 anti-copying variants with complete rubrics and hint guidance, so only the booth facts need swapping when the real details arrive.

- [x] **Depends on.** PR-02 merged, because both edit `src/db/seed.ts` and the doc status rows.
- [x] **Files.** `src/db/seed.ts`, new `docs/BOOTH_CONTENT_PACK.md`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md`.
- [x] **Change.** Add a third variant for each of the 6 placeholder booths in `src/db/seed.ts`, taking the pool from 12 to 18 questions across the five formats. Every `open_text` variant has `boothReferenceFacts`, weighted rubric criteria, and `genericExampleWarning`. Every question has `aiHintContext` text that gives guidance without raw secret answers. Write `docs/BOOTH_CONTENT_PACK.md` as a reference table of each booth's variants, formats, rubric weights, reference facts, and hint guidance, and link the swap procedure in `docs/IMPLEMENTATION_PLAN.md` under "Later Template". Mark T-03 as `Draft ready — pending real booth details`.
- [x] **Result.** 18 seeded questions, 3 per booth, validated by `validateQuestionConfigsByType`, plus the content pack reference doc.
- [x] **Unit check.** Universal Tech Gate passes. `npm run db:push`, then `npm run db:seed` twice. Pass when the second run exits 0, the question count is 18, each booth has 3 rows, and no duplicate rows exist.
- [x] **Live check.** Join 3 new players to the active session. Pass when each player receives 6 assignments, one per booth; each booth deals 3 different variant IDs across the 3 players; and the 3 players have different booth orders. As admin, `/admin/config` lists 3 variants per booth and an `open_text` rubric editor shows facts, criteria, and hint context. A player `open_text` submission with the placeholder key returns `pending_review`.
- [x] **Perf check.** Metric is `npm run db:seed` wall time and `POST /api/sessions/join` p95 across 20 sequential joins. Baseline is measured on `main` before the PR. Fails if seed time is more than 2 times baseline or join p95 is more than 20% above baseline.
- [x] **Review gate.** Operator reviews the content pack before merge.

---

## PR-04 Admin printable volunteer join cards (T-04 template)

### Why

Goal: print outside-volunteer QR and 6-character code cards from the live session instead of screenshotting the projector.

- [x] **Depends on.** PR-01 merged, because the comment pass touches TSX files. Land after PR-03 to avoid a `docs/START_HERE.md` row conflict.
- [x] **Files.** New `src/app/admin/(dashboard)/cards/page.tsx`, new `src/components/admin/VolunteerCards.tsx`, `src/components/admin/AdminNav.tsx`, `src/app/globals.css`, new `docs/EVENT_DAY_LOGISTICS.md`, `docs/START_HERE.md`, `docs/PROGRESS_LOG.md`.
- [x] **Change.** Add `/admin/cards`. The page reads sessions from `GET /api/admin/sessions`, defaults to the active session, and renders A4 cards. Each card has a QR for `/?code=<JOINCODE>`, the 6-character code in large monospace text, the join URL, and the session return room and return time. Build the URL with the same precedence as `ProjectorDisplay`: `NEXT_PUBLIC_APP_URL`, a saved override, then the browser origin. Add `@media print` rules that hide the admin chrome, place 4 cards per A4 page, and print cut guides. Add a Join Cards item to `NAV_ITEMS` in `AdminNav.tsx`. No middleware change is needed, because the existing booth role boundary already blocks `/admin/cards` and `/api/admin/sessions`. Write `docs/EVENT_DAY_LOGISTICS.md` as the confirmation checklist for `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`, join code, public URL, and paper size, with current values marked TBD where the organizer has not confirmed them. Mark T-04 as `Template ready — logistics values pending`.
- [x] **Result.** A printable join card page and a logistics checklist.
- [x] **Unit check.** Universal Tech Gate passes. `git diff` shows no public API response change.
- [x] **Live check.** Start the built app and log in as admin. Pass when `/admin/cards` redirects a logged-out request to `/admin/login`, redirects a booth session to `/admin/verify`, and renders for admin. Pass when the card code and URL match the active session from `GET /api/admin/sessions`, print preview at A4 fits 4 cards with no clipped text, and scanning the printed QR opens `/?code=<JOINCODE>` with the join form pre-filled. There are no console errors.
- [x] **Perf check.** Metric is the First Load JS for `/admin/cards` from `npm run build`. Baseline is the largest First Load JS among the existing `/admin/*` routes measured on `main` before the PR. Fails if `/admin/cards` is larger than that baseline.
- [x] **Review gate.** Operator reviews the page in the browser before merge because this PR changes an admin interaction.

---

## PR-05 Repeatable local UAT script (T-15, no-key paths)

### Why

Goal: prove the no-key quest, admin, rescue, and party flows with one rerunnable script instead of one-off manual checks.

- [ ] **Depends on.** PR-01 to PR-04 merged, because the script records UAT results for that trunk.
- [ ] **Files.** New `scripts/uat-local.mjs`, `docs/PROGRESS_LOG.md`.
- [ ] **Change.** Add a Node script with no new dependencies. It uses Node 24 global `fetch` and runs with `node --env-file=.env scripts/uat-local.mjs`. It reads `BASE_URL`, `ADMIN_PASSWORD`, and `BOOTH_PIN` from env. It creates its own session through `POST /api/admin/sessions` with a return time and walk-back buffer that cap a 45-minute run to about 17 minutes, then drives the real HTTP APIs. It prints PASS or FAIL per check and exits non-zero on any failure. The checks are:
  - [ ] `GET /api/health` returns ok.
  - [ ] 3 joined players in `not_started` state get `assignments: []` from `GET /api/state`, and no public response contains `secretConfigJson`, `boothReferenceFacts`, `rubricCriteria`, `acceptedAnswers`, `correctOptionId`, `correctPairs`, `correctOrder`, or `aiHintContext`.
  - [ ] Starting the players sets `runEndsAt` to `hardPlayCutoffAt` when the cutoff cap is tighter than the allocated duration.
  - [ ] The 3 players receive 3 different variants per booth and different booth orders.
  - [ ] Correct payloads for `mcq`, `short_text`, `drag_match`, and `drag_order` grade as solved with the expected points, using the question config from the admin API. A wrong answer is rejected during cooldown. An admin `adjust` of `-120` minutes sets the run end to now, and the next submission is rejected as expired.
  - [ ] An `open_text` submission with the placeholder key returns `pending_review`. The player flag puts it in `GET /api/admin/grading`. An admin override through `POST /api/admin/grading/[submissionId]/override` updates the points and adds an audit log entry.
  - [ ] A first hint request without `confirmUnlock` returns 409 `CONFIRMATION_REQUIRED`. With `confirmUnlock: true`, the request returns the `AI_UNAVAILABLE` error envelope and leaves `ai_hint_usages` unchanged.
  - [ ] Admin pause makes submit return `RUN_PAUSED`, resume restores submission, and adjust `+5` extends `runEndsAt`. The rescue run with `remainingMinutes: 14`, `seededPoints: 250`, `seededSolvedCount: 3`, one excluded booth, and a reason returns a new reconnect token, marks the old player superseded, and writes audit logs.
  - [ ] The *Death by AI* round advances `prompting` to `submitting` to `reveal` with `usedFallback: true` to `voting` to `results`, then ends. Pass when the players' quest scores and hint counts do not change.
- [ ] **Result.** One script that reruns the local no-key UAT checks and exits 0.
- [ ] **Unit check.** `node --check scripts/uat-local.mjs` passes. Universal Tech Gate still passes.
- [ ] **Live check.** Use a disposable DB (`TURSO_DATABASE_URL=file:./data/uat.db`, `npm run db:push`, `npm run db:seed`), build, and start `npm run start -- -p 3100`. Run `node --env-file=.env scripts/uat-local.mjs`. Pass when it exits 0, every check prints PASS, there are zero 5xx responses, and a second run after a fresh seed also exits 0. Record the summary in `docs/PROGRESS_LOG.md`.
- [ ] **Perf check.** Metric is the slowest single HTTP request and the total script wall time. Baseline is the first passing run on this PR's trunk. Fails if any request takes more than 2000 ms or the total wall time exceeds 180 seconds.

---

## PR-06 Local concurrency load harness (T-15, local half)

### Why

Goal: measure the app under 70 to 200 simulated players with a rerunnable harness, so the local concurrency evidence is a recorded number instead of a claim.

- [ ] **Depends on.** PR-05 merged, because both scripts share env conventions and edit `docs/PROGRESS_LOG.md`.
- [ ] **Files.** New `scripts/load-test.mjs`, `docs/PROGRESS_LOG.md`.
- [ ] **Change.** Add a Node script with no new dependencies. It accepts `--players`, `--duration-seconds`, and `--base-url`. It creates a session through the admin API, joins and starts N virtual players, and polls `GET /api/state` every 2000 ms with +/- 300 ms jitter. Each player opens and submits one assignment per booth when available. A small subset joins an active *Death by AI* round with submit and vote calls while the admin side advances the phases. The script prints request counts, the status histogram, the 5xx count, p50/p95/p99/max latency for `/api/state`, and throughput. It asserts N players created, 1 assignment per booth per player, no forbidden secret keys in public responses, and zero 5xx.
- [ ] **Result.** A load harness plus local numbers recorded in `docs/PROGRESS_LOG.md`. T-15 stays open for the Vercel and Turso run.
- [ ] **Unit check.** `node --check scripts/load-test.mjs` passes. Universal Tech Gate passes.
- [ ] **Live check.** Use a disposable DB, build, and start `npm run start -- -p 3100`. Run `node --env-file=.env scripts/load-test.mjs --players 70 --duration-seconds 60`. Pass when it exits 0 with zero 5xx, all invariant checks passed, and p95 `/api/state` latency at most 1500 ms on the local machine. Then run `--players 200 --duration-seconds 30` and record the numbers as informational. A failure there is logged with the limiting resource and does not block merge, because local SQLite is not the production database.
- [ ] **Perf check.** Metric is p95 `/api/state` latency under 70 players, the 5xx count, and the run to run spread. Probe is the `--players 70` run, repeated 3 times on `main` after the script lands. Baseline is the low and high p95 of those 3 runs recorded in `docs/PROGRESS_LOG.md`. Fails if any run has a 5xx, breaks an invariant, or has p95 above 1500 ms or above 1.5 times the baseline high value.

---

## What stays unproven or blocked

- Live Gemini behavior: open-text grading quality, prompt-injection detection, Singlish fairness, hint reply quality, *Death by AI* judging quality, and the real SDK timeout path. These need a valid `GEMINI_API_KEY`.
- T-01 and T-14: extra waiting-room party games are owned by other team members. The plug seam already exists in `src/modules/party-games/registry.ts` and `src/modules/party-games/server-engines.ts`.
- T-03 final content and T-04 final logistics values: both need real SIT booth details and organizer confirmation.
- T-15 production concurrency on Vercel and Turso, and T-16 deployment: both need Vercel and Turso accounts, a real key, and final content.
