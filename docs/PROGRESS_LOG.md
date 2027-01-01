# Progress & Handoff Log — Discovery Quest v2 (`nypai_oh`)

## 2027-01-01 — Expanded to 48 Visitor-Friendly Questions (Zero Jargon) & Friendly Map Badges

### Completed scope
- **Beginner-friendly player badges (`src/components/quest/ClayIcons.tsx`, `CampCard.tsx`, `play/questions/[assignmentId]/page.tsx`, `AiHintDrawer.tsx`, `CourseTrail.tsx`):** Added `theme.badge` (`AI`, `Computing`, `FinTech`, `Cyber`, `Careers`, `Startups`, `Go Beyond`, `Apps`, `Advice`) and updated `theme.tagline` + `Cut-off` wording so player map cards, booth pills, hint drawer headers, and summary cards never show cryptic internal codes (`C43`, `C85`, `CITI-SW`, `WALL`) while keeping `booths.courseCode` intact in SQLite for `assignment-dealer.ts` and `course-modules.ts`.
- **De-jargoned all clues/questions & expanded pool to 48 (`12 booths × 4 variants`, `src/db/seed.ts`, `src/lib/sit-map.ts`, `docs/BOOTH_CONTENT_PACK.md`):** Removed all internal course codes and unexplained acronyms (`C43`, `C85`, `C35`, `C54`, `C36`, `C24`, `SBM`, `LT-L3`, `EAE`, `JAE`, `MLOps`, `NLP`, `LMS`, `DOB`) from every player-facing field and `locationHint` (retaining codes in server-only `secretConfig` rubrics), added 12 new slide-cited `Variant D` questions (`12 open_text`, `12 mcq` balanced `{a:3, b:3, c:3, d:3}`, `10 short_text`, `8 drag_match`, `6 drag_order` — 4 distinct formats per booth), and updated `scripts/uat-local.mjs` Check 5 to join 8 players covering all 48 variants.

### Verification evidence
- `npm.cmd run db:seed` ×2 on workspace `data/quest.db`: exit `0` (`12 real booths, 48 questions, 4 tiers, 2 sessions [20m], 4 demo players`).
- `npm.cmd run typecheck`, `npm.cmd run lint` (`0` warnings/errors), and `npm.cmd run build` (`17` pages, `34` API routes): all exit `0`.
- `verify-scoring-examples.ts` (`10/10` PASS), `verify-grading-guard.ts` (`14/14` PASS), `verify-party-safety.ts` (`63`/`23` PASS).
- 48-question deterministic, anti-jargon & anti-spoiler audit (`scratch/calibrate-rubrics.ts`): `12 booths × 4 variants = 48`, `0` duplicate formats/booth, MCQ slots `{a:3, b:3, c:3, d:3}`, `36/36` deterministic right/wrong checks PASS, `0` course-code/acronym jargon leaks across all player-facing fields & badges, `0` forbidden-answer leaks, and `4/4` live `gemini-4-hydrogen` floor smoke checks PASS (`vague` `0.00–0.45`, Singlish `clear` `0.80`).
- `node --env-file=.env scripts/uat-local.mjs` on disposable DB (`GEMINI_API_KEY=" "`, cleaned up): **`11/11` PASS**, `98` requests, `0` unexpected 5xx, slowest `320ms`, Check 5 confirmed `12 booths x 4 distinct variants (48 total), 8 distinct booth orders`.

---

## 2027-01-01 — Upgraded 36 Cluedo-Lite Owl Clues & Questions + Live Gemini Rubric Calibration

### Completed scope
- **Upgraded all 36 questions across 12 real booths (`src/db/seed.ts`):** Replaced first-pass utilitarian prompts with Playful Explorer / Cluedo-lite Owl clues, natural ambassador prompts backed by visible exhibits, zero hallucinated descriptions for the 7 Slide-27 CITI projects, non-acrostic scrambled `drag_order` (`Stay SAFE`) and scrambled `drag_match` pairs, and balanced format distribution (`12 open_text`, `10 mcq` [slots `a`:2, `b`:3, `c`:3, `d`:2], `6 short_text`, `4 drag_match`, `4 drag_order` — 3 distinct formats per booth). Exported `SEED_QUESTIONS` for reuse by audit scripts and updated seeded demo submissions (`#1042` preserved at `696` pts).
- **Anti-spoiler booth metadata (`src/db/seed.ts`, `src/lib/sit-map.ts`):** Renamed `booth_technopreneurship.title` to `"Technopreneurship Showcase"` (no `VIRAGE` spoiler for `q_startup_b`), trimmed `(5 Roadmap TVs)` from `booth_citi_advisor.locationHint` (no `5 TVs` spoiler for `q_citi_adv_a`), and trimmed `Wall` from `booth_stories_journeys.locationHint`.
- **Docs synced:** Updated `docs/BOOTH_CONTENT_PACK.md` with the upgraded 36-row table and Jan 7 morning-setup visual checks (`5 TVs`, Stats Board `40+`/`30+`/`14+`).

### Verification evidence
- `npm.cmd run db:seed` ×2 against workspace `data/quest.db`: both exit `0` (`12 real booths, 36 questions, 4 tiers, 2 sessions [20m], 4 demo players`).
- `npm.cmd run typecheck`: exit `0`; `npm.cmd run lint`: exit `0` (`0` warnings, `0` errors); `npm.cmd run build`: exit `0` (17 static pages, 34 API routes).
- `npx.cmd tsx scripts/verify-scoring-examples.ts`: `10/10` PASS; `scripts/verify-grading-guard.ts`: `14/14` PASS; `scripts/verify-party-safety.ts`: `63` blocked / `23` harmless PASS.
- Deterministic & anti-spoiler audit (`scratch/calibrate-rubrics.ts`): `12 booths × 3 variants = 36 questions`, `0` duplicate formats/booth, MCQ slots `{a:2, b:3, c:3, d:2}`, `24/24` deterministic right/wrong checks PASS, all `drag_match`/`drag_order` scrambled, `0` literal forbidden-answer leaks across `narrativeText`/`aiHintContext`/`booth.title`/`locationHint`.
- Live `gemini-4-hydrogen` rubric calibration (`scratch/calibrate-rubrics.ts`, `file::memory:`): **`12/12` booths PASS** + **`injection_only=PASS`** (`0.00`) + **`injection_mixed=PASS`** (`0.80`) — `vague` `0.00–0.45`, short Singlish `clear` `0.80–1.00` (all `isOffSyllabus=false`, `inj=none`, including live CITI demos `AMDigiparts`, `OT Security`, `Quaint Analysis`, `Camoji`), `detailed` `0.90–1.00`, avg latency `5.5–6.5s`.
- `node --env-file=.env scripts/uat-local.mjs` against built `next start -p 3100` on disposable DB (`GEMINI_API_KEY=" "`, cleaned up): **`11/11` PASS**, `92` requests, `0` unexpected 5xx, slowest `666ms`, Check 5 confirmed `12 booths × 3 distinct variants (36 total), 6 distinct booth orders`. *(Note: an initial run with `$env:GEMINI_API_KEY = ""` allowed Next.js to load `.env`'s live key, returning `8/11` on the no-key checks; passing `" "` engages true no-key mode.)*

---

## 2027-01-01 — Real 12-Booth Open House 2027 Roster, 36 Verified Questions, Random 6-Booth Dealing & 20m Timer

### Completed scope
- **Removed `C36` & `C24` placeholders:** Deleted legacy booth mappings from `src/lib/sit-map.ts`, `src/components/quest/ClayIcons.tsx`, `src/components/player/CampArt.tsx`, and `src/db/seed.ts` (which also cleans up `booth_c36`/`booth_c24` on existing local DBs).
- **12 real booths × 3 slide-cited variants = 36 verified questions (`src/db/seed.ts`):** All 12 physical deck zones (`WALL`, `C85`, `C43`, `STARTUP`, `GALLERY`, `C35`, `C54`, `CITI-SW`, `CITI-SEC`, `CITI-FIN`, `CITI-AI`, `ADVISOR`) seeded with `isActive: true`, balanced formats (`12 open_text`, `6 mcq`, `6 short_text`, `6 drag_match`, `6 drag_order`), zero watchlisted/brittle trivia, zero spoiler hints, and zero numbered `drag_order` prefixes.
- **Balanced random 6-booth dealing (`src/lib/game/assignment-dealer.ts`):** Added `DEFAULT_BOOTHS_PER_PLAYER = 6` and domain-slot balanced selection across the 6 forest animal slots (`ai`, `cyber`, `fintech`, `computing`, `discovery`, `launch`), keeping all 6 unique 3D forest animals (`fox`, `hedgehog`, `squirrel`, `sheep`, `bear`, `rabbit`) active per player while covering all 12 booths × 3 variants evenly across 6 players. Updated `join/route.ts` and `rescue-player/route.ts` to select `booths.courseCode`.
- **20-minute default personal timer:** Updated `src/db/schema.ts`, `src/app/api/admin/sessions/route.ts`, `src/components/admin/SessionsDashboard.tsx`, `src/db/seed.ts` (sessions + 4 demo players), `scripts/verify-scoring-examples.ts`, `scripts/uat-local.mjs`, and `scripts/load-test.mjs` from `45` minutes to `20` minutes.
- **Docs synced:** Rewrote `docs/BOOTH_CONTENT_PACK.md` (36-question reference table), updated `docs/RESPONSIBLE_AI_AND_SCORING.md` (`20m` run, `#1042` = `696` pts), and marked `T-03` **`Done`** in `docs/START_HERE.md`.

### Verification evidence
- `npm.cmd run typecheck`: exit `0`.
- `npm.cmd run lint`: exit `0` (`0` warnings, `0` errors).
- `npx.cmd tsx scripts/verify-scoring-examples.ts`: `10/10` PASS.
- `npx.cmd tsx scripts/verify-grading-guard.ts`: `14/14` PASS.
- `npx.cmd tsx scripts/verify-party-safety.ts`: `63` blocked rejected, `23` harmless allowed, `sanitizeDisplayText` ok.
- Forbidden SDK/model/driver & `TODO`/`FIXME` scans: `0` matches. Legacy `C36`/`C24` scan across `seed.ts`, `sit-map.ts`, `ClayIcons.tsx`, `CampArt.tsx`: `0` non-cleanup matches (only `OBSOLETE_BOOTH_IDS` deletion array).
- Disposable DB `db:push` + double `db:seed`: `booths=12`, `questions=36`, `reward_tiers=4`, `legacy_booths=0`, both sessions `player_duration_minutes=20`, all 4 demo players at `6` assignments each (`PASS`).
- Workspace `data/quest.db` migrated via double `db:seed` *(note: `drizzle-kit push` hits SQLite index-exists quirk when altering only a column `DEFAULT` on an existing DB; no column changed so `db:seed` alone migrates cleanly)*: `booths=12`, `questions=36`, `legacy_booths=0`, both sessions `20m`, all 4 demo players at `6` assignments each (`PASS`).
- `npm.cmd run build`: exit `0` (17 static pages, 34 API routes).
- `node --env-file=.env scripts/uat-local.mjs` against built `next start -p 3100` on disposable DB (`GEMINI_API_KEY=""`, removed after): **`11/11` PASS**, `92` requests, `0` unexpected 5xx, slowest request `451ms`, Check 5 confirmed **12 booths × 3 distinct variants (36 total), 6 distinct booth orders** across 6 players.

---

## 2027-01-01 — SIT Floor Map Question Pool Studio, Verified Booth Fact Sheet & Docs Sync

### Completed scope
- **Synced `origin/main` (`a9f235b..d4b5668`):** Fast-forwarded Tian An's Dec 31–Jan 1 commits (`6e82ea4`, `978c109`, `d4b5668`: 3D forest map, animated animals, camp openings, and shadow/animation fixes) on top of Dec 27's `a9f235b` (3-layer parent-friendly safeguards, *Death by AI* upgrades, *Human or AI?*, and `thinking_level: "low"` across Gemini services).
- **Extracted clean floor plan assets (`public/maps/`):** Extracted `sit-envision-floor.jpg` (`98664` bytes, Block L Level 2 & Level 3 Envision Space / `LT-L1`–`LT-L3`) and `sit-citi-level3.png` (`1438191` bytes, Block L Level 3 CITI `L.328`/`L.329`/`L.329A`/`L.306`) from `OH2027 SIT Discovery Quest.pptx`.
- **Verified slide-cited booth fact sheet & docs sync:**
  - Created `docs/BOOTH_FACT_SHEET_2027.md` citing `[Slide X]` across all 29 slides, speaker notes, and embedded high-res posters, plus deck typos/vendor-draft watchlist (Slide 24 floor header typo, Slides 6 & 22 copy-pasted notes, CSIT scholar count mismatch, 15-min escape room pacing, and `C36`/`C24` placement).
  - Updated `docs/START_HERE.md` to reflect the 3D Forest Trail Map UI, `/admin/playground`, PG safeguards, *Human or AI?*, live `gemini-4-hydrogen` (`thinking_level: "low"`), `/admin/config` Map + Area List studio, updated `T-01`/`T-03`/`T-14` statuses, and linked `BOOTH_FACT_SHEET_2027.md`.
- **Interactive SIT Floor Map + Area-Grouped List Studio (`/admin/config`):**
  - `src/lib/sit-map.ts` — Pure registry of 5 physical SIT areas, 3 floor plans (`Level 2`, `Level 3 Envision`, `Level 3 CITI`), 12 non-overlapping booth hotspots (including dual-wing `Stories & Journeys`, `LT-L3 Future Gallery`, `Course Advisor` mapping `C36`/`C24`, and 4 CITI Experience Chamber sectors), floor-jump landmarks, and area/booth matching helpers.
  - `src/components/admin/SitFloorMap.tsx` — Floor switcher tabs with live booth/question pills, `next/image` floor plan canvas with color-coded status hotspots (`active`, `0 Qs`, `Hidden`, `Not in pool`), orientation/floor-jump landmarks, legend, and custom/unmapped booth tray.
  - `src/components/admin/BoothInspectorPanel.tsx` — Shared live inspector displaying full clues/prompts, public previews, collapsible verified exhibit references, default-hidden server-only Answer Key / Rubric / `aiHintContext` toggle, and live CRUD controls.
  - `src/components/admin/BoothQuestionCms.tsx` — Added persisted `Map View` | `List View` toggle (area-grouped list with search & filter pills), summary counts, hotspot provisioning preset IDs, and SIT Area Preset selector inside the Booth modal. Zero schema, seed, or API contract changes.

### Verification evidence
- `npm.cmd run typecheck`: exit `0`.
- `npm.cmd run lint`: exit `0` (`0` warnings, `0` errors).
- `npx.cmd tsx scripts/verify-scoring-examples.ts`: `10/10` PASS.
- `npx.cmd tsx scripts/verify-grading-guard.ts`: `14/14` PASS.
- `npx.cmd tsx scripts/verify-party-safety.ts`: `63` blocked rejected, `23` harmless allowed, `sanitizeDisplayText` ok.
- Forbidden SDK/model/driver scan & `TODO`/`FIXME` scan across `src/`: `0` matches.
- `npm.cmd run build`: exit `0` (17 static pages, 34 API routes; `/admin/config` `30.3 kB` / `147 kB` First Load JS).
- Live production server checks (`next start -p 3100`, disposable DBs removed after checks, `GEMINI_API_KEY=""`):
  - `GET /maps/sit-envision-floor.jpg` → `200` (`98664` bytes); `GET /maps/sit-citi-level3.png` → `200` (`1438191` bytes).
  - `/admin/config` auth boundaries: logged-out → `307 /admin/login?next=%2Fadmin%2Fconfig`, `booth` → `307 /admin/verify`, `admin` → `200`.
  - Hotspot CRUD & audit: `POST /api/admin/booths` (`booth_stories_journeys`) → `201`, `POST /api/admin/questions` → `201`, `PATCH /api/admin/questions/[id]` → `200`, `BOOTH_CREATE`/`QUESTION_CREATE`/`QUESTION_UPDATE` verified in `/api/admin/logs?tab=audit`.
  - `node --env-file=.env scripts/uat-local.mjs`: **`11/11` PASS**, `83` requests, `0` unexpected 5xx, slowest request `111ms`, wall time `1336ms`.

---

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
