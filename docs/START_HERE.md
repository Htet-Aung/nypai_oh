# Start Here — Discovery Quest v2 Onboarding & Handoff Guide

Welcome to **`nypai_oh` (Discovery Quest)** — the mobile-first interactive scavenger hunt and waiting-room party game platform built by **NYP AI** for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**.

> **If you just opened this repo (human or AI coding agent):** read this file first. It summarizes the locked-in v2 product direction, what changed from our earlier v1 plan, what is already coded vs. what needs refactoring or building, and exactly where to look next so nobody has to guess.

---

## 1. TL;DR — What Discovery Quest Is Now (v2)

Prospective students scan a room QR code (or enter a 6-character room code) in the starting room, go for refreshments, and tap **Start My Quest** **on their own timing** (with volunteers outside also holding the QR/code for latecomers or reconnects). Only when they press Start do their personal clues appear and their individual countdown begin—capped so everyone finishes in time to walk back to the starting room by the hard event deadline, with an early warning if they wait too long. Clues guide visitors across existing SIT booths and campus showcases (e.g., Article Wall, diploma booths, talking to volunteers), using **multiple question variants per booth** to prevent groups from copying, and **phone-friendly quiz formats** (`open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`). Open-ended written answers are evaluated by Gemini with **Responsible AI explainability** (rubric breakdown, evidence quotes, bias/Singlish fairness, and facilitator override), while deterministic backend TypeScript computes points from answer depth, completion, time efficiency, and AI hint usage. When visitors finish early and wait back in the starting room for prize awarding, the facilitator can launch **live Waiting-Room TV + phone minigames** (starting with **Death by AI**) with soft player-count suggestions and no hard lockouts. Admins also have full **technical rescue tools** to pause/resume players, generate 1-click reconnect QRs, or provision a fresh replacement run with pre-seeded points/solved count and a custom remaining timer (e.g., `14` mins).

```mermaid
flowchart TD
    A["1. Scan QR / Enter 6-Char Code\nin Starting Room or Outside Volunteers"] --> B["2. Refreshments Break\nPre-Start Screen (Clues Hidden)\nShows Return Room + Start-Soon Warning"]
    B --> C["3. Player Taps 'Start My Quest'\nPersonal Timer Starts\nCapped at Hard Play Cutoff"]
    C --> D["4. Explore SIT Booths\nShuffled Order + Multi-Variant Pools\nPhone Quizzes + Optional AI Hints"]
    D --> E["5. LLM Rubric Grading + Points Math\nExplainable Feedback + Flag Option"]
    E --> F["6. Time Up / All Solved\nReturn-to-Room Pass + 4-Digit ID"]
    F --> G["7. Back in Starting Room\nWaiting-Room TV + Phone Party Games\n(e.g., Death by AI) -> Prize Awarding"]
```

---

## 2. What Changed From Our Earlier Plan (v1 → v2)

If you remember our earlier WhatsApp summary or read older commits, here is the exact v1 → v2 delta:

| Area | Earlier v1 Plan | Locked-In v2 Direction |
| :--- | :--- | :--- |
| **Hosting & DB** | Local laptop + Cloudflare Tunnel + local SQLite | **Vercel Serverless + Turso (`@libsql/client`)** in production; local `file:./data/quest.db` in dev *(already migrated and on `main`)* |
| **Booth Challenges** | Custom per-course mini-games (`C43` *Death by AI* clue, etc.) | **Physical SIT booth & campus clues** (Article Wall, volunteer Q&A, showcase observation). No custom per-booth mini-games for clues. |
| **Anti-Copying** | 1 fixed clue per course, shuffled display order | **Multiple question variants per booth** (`booths` → `questions` pool → `player_assignments`) + per-player shuffled booth order |
| **Answer Formats** | Keyword `text`, `mcq`, and `ai_scenario` | **Phone-friendly quiz formats:** `open_text` (LLM-graded), `short_text`, `mcq`, `drag_match`, `drag_order` |
| **Timer Model** | Shared room-wide 45m timer started once by IC | **Staggered self-started personal timers** starting only when player taps **Start**; capped by room `hardPlayCutoffAt` (`returnByAt - walkBackBuffer`); players cannot pause (Admin can) |
| **Scoring & Prizes** | Binary solved-clue count + AI hint count tiers | **Points-based scoring + Explainable LLM grading** (depth bands, evidence quotes, Responsible AI guardrails, deterministic math). Exact weights & prize mapping TBD/configurable |
| **Disconnect Rescue** | Cookie + `localStorage` + 3-field recover | **4-layer recovery** + **Admin Fresh Rescue Run** (pre-seed points/solved count, exclude visited booths, custom remaining minutes e.g. `14m`, scannable transfer QR) |
| **Waiting Room** | Static waiting screen / direct to Lucky Draw | **TV + Phone Live Party Minigames** launched by facilitator for early returners (**Death by AI** confirmed as Game #1; more to brainstorm) |

---

## 3. What Is Confirmed vs. Still TBD

| Topic | Status | Details |
| :--- | :--- | :--- |
| **Core Architecture & Tech Stack** | **Confirmed** | Next.js 15+ (App Router), React 19, TypeScript strict, Tailwind v4, Drizzle + Turso `@libsql/client`, `@google/genai >= 3.5.0` (`v1` Interactions API, `gemini-4-hydrogen`), Vercel Hobby. |
| **Staggered Self-Start & Hard Cutoff** | **Confirmed** | Clues hidden until Start; personal timer capped at `hardPlayCutoffAt`; Start-Soon warning; return room location displayed; players cannot pause, Admins can. |
| **Booth Question Pools & Mobile Formats** | **Confirmed** | Multi-variant pools per booth; 5 phone formats (`open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`). |
| **Admin Rescue Flow** | **Confirmed** | Pause/resume/+time per player, 1-click reconnect QR, and fresh rescue run with pre-seeded points/solved count + custom remaining minutes. |
| **Responsible AI Grading Architecture** | **Confirmed** | LLM outputs structured rubric criteria + quotes + flags; deterministic TS computes points; player sees breakdown + can flag for facilitator; Admin can override. |
| **Actual Booth Locations & Real Questions** | **TBD (Later)** | Booth details haven't been handed over yet. Seed placeholder booths/variants now; edit/populate via Admin CMS later. |
| **Exact Scoring Weights & Points→Prize Rule** | **Confirmed (Configurable)** | Defaults are locked and verified in [RESPONSIBLE_AI_AND_SCORING.md](./RESPONSIBLE_AI_AND_SCORING.md) (`DEFAULT_SCORING_CONFIG` + `SEED_TIERS`), and remain editable per session in `/admin/grading` without code changes. |
| **Waiting-Room Bonus Points** | **TBD (Default 0)** | Party games default to non-scoring (`0` quest pts), with an optional configurable bonus toggle if the team later decides to award small points. |
| **Additional Waiting-Room Minigames** | **TBD (Later)** | **Death by AI** (TV + Phones) is confirmed as Game #1. More non-slop turn-based games will be brainstormed later and plugged into `src/modules/party-games/`. |

---

## 4. What's Already Built & Working So Far (on `main`)

All core v2 platform tracks — **v2 Foundation (`T-05`), Track A Quest Backend (`T-06`), Track B Mobile Player UI (`T-07`, `T-08`), Track C Admin v2 (`T-11`, `T-12`), Track D Gemini Responsible AI (`T-09`, `T-10`), and Track E Waiting-Room Party Arena (`T-13`)** — are implemented and verified on **`main`**. See [PROGRESS_LOG.md](./PROGRESS_LOG.md) for the full milestone & verification log.

The six local-phase PRs in [PHASE_PLAN.md](./PHASE_PLAN.md) (`PR-01` through `PR-06`) laid the backend, admin, and verification baseline. On top of that, the visitor UI has evolved through the dark 3D claymorphism redesign (`9d95357`, `92d82f3`) into the current **3D Forest Trail Map** with animated animals, camp opening animations, and owl guide (`5c73295`, `c5a5155`, `6e82ea4`–`d4b5668`), and the waiting-room party suite now includes the standalone **Playground** host dashboard (`/admin/playground`), 3-layer parent-friendly safeguards, upgraded **Death by AI**, and **Human or AI? (Turing Bluff)** (`a9f235b`).

### Already Implemented & Working Today
1. **Next.js 15 + React 19 + Tailwind v4 + Turso/Drizzle Stack + ESLint:**
   * `src/db/index.ts` (`@libsql/client` supporting local `file:./data/quest.db` and remote Turso `libsql://`), `next.config.ts`, `drizzle.config.ts`, `src/env.ts`, `eslint.config.mjs`, and `/api/health`.
2. **v2 Core Foundation (`T-05`):**
   * Complete 13-table v2 Drizzle schema (`src/db/schema.ts`), v2 API/question/party-game contracts (`src/types/api.ts`, `src/types/question.ts`, `src/types/party-game.ts`), and pure deterministic engines (`src/lib/game/{timer-engine,scoring-engine,assignment-dealer,text-normalize,tier-engine}.ts`).
   * Idempotent v2 seed (`src/db/seed.ts`): **12 real Open House 2027 SIT booths** × 3 slide-cited question variants each (`36` questions across `open_text` with rubrics, `short_text`, `mcq`, `drag_match`, `drag_order` — zero `C36`/`C24`), balanced random **6-booth dealing per player** across all 6 unique 3D forest animal slots, **20-minute** default personal timer, 4 v2 reward tiers, 2 sessions (`SIT27A` active with room cutoff & scoring config, `SIT27B` draft), and 4 demo players (`#1042`, `#2088`, `#3019`, `#4055`).
3. **Dual-Role Staff Auth & Route Protection:**
   * `src/lib/auth/staff-auth.ts`, `src/middleware.ts`, and `/admin/login`.
   * `ADMIN_PASSWORD` grants full `admin` access; `BOOTH_PIN` grants `booth` role strictly restricted to `/admin/verify` and verification APIs.
4. **Track A — Quest Backend, Staggered Timers & Recovery APIs (`T-06`):**
   * `src/lib/auth/player-auth.ts` (`dq_player_token` cookie + `X-Player-Token` header) and `src/lib/game/player-state.ts` (lazy expiration, `assignments: []` while `not_started`, zero secret leakage).
   * `src/app/api/sessions/{join,recover,start,finish,logout}` (balanced variant dealing, `hardPlayCutoffAt` capping, 3-field & single-use `?recover=` recovery, `superseded` guard), `GET /api/state`, and `src/app/api/questions/[assignmentId]/{route,submit,flag}` with deterministic evaluators (`short_text`, `mcq`, `drag_match`, `drag_order`) and a clean `pending_review` fallback for `open_text`.
5. **Track C — Admin v2, Player Rescue, Interactive SIT Map Question Studio & Verification Suite (`T-11`, `T-12`):**
   * **`/admin`** — Room cutoff & return-location controls, live players table, Pause/Resume/Adjust timer, 1-Click Reconnect QR, and **Provision Fresh Rescue Run** (`remainingMinutes`, `seededPoints`, `seededSolvedCount`, `excludedBoothIds`, optional `supersedePlayerId`, audit log).
   * **`/admin/config`** — **Interactive SIT Floor Map + Area-Grouped List Question Pool Studio** (`BoothQuestionCms.tsx`, `SitFloorMap.tsx`, `BoothInspectorPanel.tsx`, `src/lib/sit-map.ts`, `/api/admin/booths/**`, `/api/admin/questions/**`), toggling between actual Block L **Level 2 (Envision Space & LT-L3 Future Gallery)**, **Level 3 Envision Space**, and **Level 3 CITI (Innovation Hub & Course Advisor)** floor plans (`public/maps/`), with live add/edit/toggle/delete of booths, variants, and rubrics.
   * **`/admin/grading`** — Session `scoringConfigJson` editor, Reward Tiers editor, and Flagged/Pending AI Grades Human-in-the-Loop override queue (`/api/admin/grading/**`, `/api/admin/tiers`).
   * **`/admin/logs`** — Searchable v2 Participants, Submissions (w/ rubric & flags), AI Messages & Audit Logs + UTF-8 BOM CSV exports + 13-table JSON DB snapshot backup (`/api/admin/logs/**`, `/api/admin/backup`).
   * **`/admin/cards`** — Printable A4 4-up volunteer QR & 6-char join code cards.
   * **`/admin/playground`** — Standalone host dashboard for launching, moderating, and pacing waiting-room party games.
   * **`/admin/projector`** — Fullscreen 16:9 Room TV with QR, Join Code, Return Room & Hard Cutoff countdown, live player counts, and live Party Game TV panel (`ProjectorDisplay.tsx`, `/api/admin/sessions/[sessionId]/projector`).
   * **`/admin/verify`** — Fast 4-digit Player ID lookup with v2 points breakdown, tier evaluation, Claim (`admin | booth`) & Undo (`admin` only) (`VerifyLookupWorkspace.tsx`, `/api/admin/verify/**`).
6. **Track B — Mobile Player UI, 3D Forest Map & 5 Touch-Friendly Quiz Renderers (`T-07`, `T-08`):**
   * `src/lib/auth/player-client.ts` (dual cookie + `X-Player-Token` `localStorage` persistence) and `src/hooks/use-quest-state.ts` (server-synced `clockOffsetMs`, `250ms` local tick, `3s ± 300ms` jittered polling + `visibilitychange`).
   * `/` (Join / Resume banner / 3-field Recover drawer / `?recover=` magic QR), `/play` (Pre-Start Ready Screen with hidden clues, Return Room, Start-Soon warning, Start confirmation → Active Quest Hub with sticky personal countdown, no player pause button, **3D Forest Trail Map & List toggle** with animated animals, owl guide, and camp opening animations under `public/forest/`), `/play/questions/[assignmentId]` (all 5 pluggable mobile renderers: `open_text` w/ `localStorage` draft autosave, `short_text`, `mcq`, `drag_match` w/ tap-to-pair, `drag_order` w/ Up/Down buttons, `ExplainableScoreCard` + Flag modal), and `/play/summary` (Return Pass, giant 4-digit ID, live server clock, points breakdown, course trail, `/play/party` CTA).
7. **Track D — Gemini Responsible AI Grader & Anti-Spoiler Hints (`T-09`, `T-10`):**
   * `src/lib/ai/{client,grading-service,hint-service,rate-limit,input-guard,course-modules}.ts`, `src/modules/questions/open-text/evaluator.ts` wired into `server-evaluators.ts`, `/api/questions/[assignmentId]/hints`, and `<AiHintDrawer />`.
   * `@google/genai` `ai.interactions.create` (`gemini-4-hydrogen` with **`thinking_level: "low"`** verified live against real API key), `<student_answer>` prompt-injection fence, Singlish/typo fairness, deterministic rubric math, `10s` `pending_review` fallback, `409 CONFIRMATION_REQUIRED` first-unlock gate with zero-penalty rollback on AI error, and exact-answer regex scrubbing.
8. **Track E — Waiting-Room Party Arena, PG Safeguards & Two Games (`T-13`, `T-14` partial):**
   * **3-Layer Parent-Friendly Safeguards:** Instant deterministic SG/English profanity, slur, URL, and spam filter (`src/lib/party/content-safety.ts`), Gemini PG screening, and host moderation + Safe Screen panic button (`PlaygroundDashboard.tsx`, `PartyTvShell.tsx`).
   * **Game #1 — *Death by AI*:** Staged 1-by-1 no-spoiler TV reveal, multi-round standings/streaks, live PG prompt generator, open spectator voting, optional SFX, and batch Gemini judging (`channel = 'party_game'`, zero quest penalty).
   * **Game #2 — *Human or AI? (Turing Bluff)*:** Full TV + phone + Playground implementation (`src/modules/party-games/human-or-ai/`, `src/lib/ai/human-or-ai-service.ts`) with DevTools anonymization.

### What Is NOT Built Yet (Next Up)
* **Event-Day Logistics & Optional 3rd Party Game (`T-04`, `T-01`/`T-14`):** Lock in room/cutoff values & print volunteer cards; optionally design/add a 3rd waiting-room party game beyond *Death by AI* and *Human or AI?*.
* **Event-Day Deployment (`T-15` prod load test, `T-16`):** Vercel + Turso production deployment with live `GEMINI_API_KEY` and `70–200` concurrency test against prod.

---

## 5. Remaining Tasks & Team Claim Board

**How to Claim a Task:** Edit the **Owner / Status** cell below with your name/initials and status (`Claimed` / `In Progress` / `Done`) and push to `main` (or announce in group chat before editing so two people don't grab the same task). **Never mark a task `Done`** until every item for that task passes in **[VERIFICATION_CHECKLIST.md](./VERIFICATION_CHECKLIST.md)**.

### A. Ideation, Content & Lecturer Alignment *(Can start immediately — no code blockers)*

| ID | Task | Details & Deliverable | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-01`** | **Ideate Waiting-Room Party Games (Beyond *Death by AI*)** | Brainstorm 2–3 genuinely fun, non-slop, turn-based TV + phone games for early finishers waiting back in the starting room (must work with soft player counts and Vercel + Turso polling). | `Human or AI? selected & built; optional 3rd game TBD` |
| **`T-02`** | **Ideate & Finalize Scoring Math + Responsible AI Rationale** | Tune `scoringConfigJson` weights ($Q_i$, AI-hint factor $H(h_i)$, completion bonus, staggered-fair time bonus), decide how points map to prizes, confirm waiting-room bonus policy (`0` by default), and prepare clear math/Responsible AI justification for our lecturer (see [RESPONSIBLE_AI_AND_SCORING.md](./RESPONSIBLE_AI_AND_SCORING.md)). | **`Done`** |
| **`T-03`** | **Author Booth Question Pools & Grading Rubrics** | Write 2–3 anti-copying question variants per SIT booth across the 5 quiz formats (`open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`) + `boothReferenceFacts`, depth-band rubrics (generic vs. specific vs. in-depth), and `aiHintContext` (see [BOOTH_CONTENT_PACK.md](./BOOTH_CONTENT_PACK.md) and [BOOTH_FACT_SHEET_2027.md](./BOOTH_FACT_SHEET_2027.md)). | **`Done` (12 real booths × 3 variants = 36 verified Qs)** |
| **`T-04`** | **Event-Day Room Logistics & Outside Volunteer QR Cards** | Confirm `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`, and prepare QR + 6-char join code cards/printouts for outside volunteers (see `/admin/cards` and [EVENT_DAY_LOGISTICS.md](./EVENT_DAY_LOGISTICS.md)). | `Template ready, logistics values pending` |

### B. Core v2 Foundation *(Must finish first before v2 code tracks merge)*

| ID | Task | Details & Kickoff Prompt | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-05`** | **Phase 1 — v2 Schema, DTOs, Core Engines & Seed** | Upgrade `src/db/schema.ts` (13 tables), `src/types/` (`api.ts`, `question.ts`, `party-game.ts`), `src/lib/game/` (`timer-engine.ts`, `scoring-engine.ts`, `assignment-dealer.ts`, `text-normalize.ts`, `tier-engine.ts`), and `src/db/seed.ts`. Use **`Prompt 1`** in [IMPLEMENTATION_PLAN.md §5](./IMPLEMENTATION_PLAN.md#5-ready-to-paste-kickoff-prompts-for-teammates-ai-agents). | **`Done (H)`** |

### C. Quest Backend & Mobile Player UI

| ID | Task | Details & Dependencies | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-06`** | **Track A — Core Quest Backend, Staggered Timers & Recovery APIs** | `player-auth.ts`, `join`/`start`/`finish`/`recover` (3-field + magic QR), `/api/state` (hides clues while `not_started`), `/api/questions/[assignmentId]` + `/submit` + `/flag`, deterministic evaluators (`short_text`, `mcq`, `drag_match`, `drag_order`). *Needs `T-05`.* Use **`Prompt A`**. | **`Done (H)`** |
| **`T-07`** | **Track B (Part 1) — Mobile Player UI Base (`/`, `/play`, `/play/summary`)** | Initial mobile participant UI shell & join/play/summary screens. | **`Done`** |
| **`T-08`** | **Track B (Part 2) — Player UI v2 Upgrade & 5 Touch-Friendly Quiz Renderers** | Pre-Start Ready Screen (Start-Soon warning, Return Room, hidden clues), `useQuestState` personal timer, `open_text` (w/ draft autosave), `short_text`, `mcq`, `drag_match` (drag + tap-to-pair), `drag_order` (drag + up/down buttons), Explainable Score ("Why I got this score") + Flag button, Return Pass → `/play/party`. | **`Done`** |

### D. Gemini Responsible AI Grader & Hints

| ID | Task | Details & Dependencies | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-09`** | **Track D (Part 1) — Explainable LLM Open-Text Grader** | `src/lib/ai/client.ts` & `grading-service.ts` (`@google/genai >= 3.5.0`, `gemini-4-hydrogen`), `open-text/evaluator.ts`, structured rubric JSON, `<student_answer>` anti-injection fence, Singlish/typo fairness, `10s` `pending_review` fallback, `gradingAuditJson`. *Needs `T-05`.* Use **`Prompt D`**. | **`Done`** |
| **`T-10`** | **Track D (Part 2) — Anti-Spoiler AI Hint Service & `<AiHintDrawer />`** | `hint-service.ts` (multi-turn + exact-answer scrubber), `rate-limit.ts`, `/api/questions/[assignmentId]/hints` (`confirmUnlock` gate, per-question cap), and mobile `<AiHintDrawer />`. *Needs `T-05`.* Use **`Prompt D`**. | **`Done`** |

### E. Admin Dashboard v2, Player Rescue & CMS

| ID | Task | Details & Dependencies | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-11`** | **Track C (Part 1) — Admin Live Ops & Player Rescue Console** | Upgrade `/admin` & `/api/admin/sessions/**` for room cutoff controls, live players table, Pause/Resume/Adjust timer, 1-click Reconnect QR, and **Provision Fresh Rescue Run** (pre-seeded points/solved count, excluded booths, custom remaining mins like `14m`, audit log). *Needs `T-05`.* Use **`Prompt C`**. | **`Done (H)`** |
| **`T-12`** | **Track C (Part 2) — Booth/Variant/Rubric CMS, Flagged Grades Override & Verify v2** | Upgrade `/admin/config` (booths + multi-variant pools + rubrics), build `/admin/grading` (Scoring Config + flagged/pending grades Human-in-the-Loop override), update `/admin/verify`, `/admin/logs`, and `/admin/projector` TV mount. *Needs `T-05`.* Use **`Prompt C`**. | **`Done (H)`** |

### F. Waiting-Room Live Party Minigames (TV + Phones)

| ID | Task | Details & Dependencies | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-13`** | **Track E (Part 1) — Party Game Engine & *Death by AI* (TV + Phones)** | `src/modules/party-games/` registry & phase state machine, `party-judge.ts` (batch Gemini judging, `channel='party_game'`, zero quest penalty), `use-party-state.ts`, *Death by AI* `TvView` + `PhoneView`, `/play/party`, and `/admin/party` facilitator panel (live waiting count, soft player counts, no hard lockouts). *Needs `T-05`.* Use **`Prompt E`**. | **`Done`** |
| **`T-14`** | **Track E (Part 2) — Build Additional Waiting-Room Minigames** | Implement the extra non-slop party games designed in `T-01` under `src/modules/party-games/<slug>/`. *Needs `T-01` + `T-13`.* | `Human or AI? done (a9f235b); optional 3rd game TBD` |

### G. Integration, QA & Event-Day Deployment

| ID | Task | Details & Dependencies | Owner / Status |
| :--- | :--- | :--- | :--- |
| **`T-15`** | **End-to-End UAT, Responsible AI Red-Teaming & Load Testing** | Execute [IMPLEMENTATION_PLAN.md §6](./IMPLEMENTATION_PLAN.md#6-pre-event-definition-of-done--verification-checklist) checklist (zero secret leaks, clock skew, `4:45 PM` → `30m` cap, Admin pause & `14m` Rescue Run, prompt-injection & Singlish tests, *Death by AI* TV+phone rehearsal, `70–200` concurrency test). *Needs `T-06`–`T-13`.* | `Local UAT & load test done; live Gemini & Vercel/Turso pending` |
| **`T-16`** | **Vercel + Turso Production Setup & Event Dress Rehearsal** | Provision Turso DB + Vercel env vars, push schema & real booth questions (`T-03`), test on campus 4G/Wi-Fi + starting room TV. *Needs `T-03` + `T-15`.* | `Unclaimed` |

---

## 6. Documentation Map (Read Order)

| Document | What It Covers | Who Needs It |
| :--- | :--- | :--- |
| **[AGENTS.md](../AGENTS.md)** | Hard tech-stack rules, forbidden legacy packages/models, and **8 non-negotiable architectural invariants**. | **Every AI agent** (loaded automatically by tools that read `AGENTS.md`) |
| **[docs/PRD.md](./PRD.md)** | Product Requirements Document (v2.0): event timeline, staggered timer math, booth pools, mobile screens, Admin Rescue, Responsible AI scoring requirements, Death by AI party game. | Product, UI, Backend, AI, Admin devs |
| **[docs/TSD.md](./TSD.md)** | Technical Specification & Architecture Design Document (**TSD / ADD v2.0**): full Drizzle schema, REST API contracts, timer & rescue math, `@google/genai` grading/hint code, pluggable question & party-game interfaces. | All developers & AI agents |
| **[docs/IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)** | v1 → v2 migration map, Phase 1 foundation steps, 5 conflict-free parallel tracks (`A`–`E`), copy-paste AI kickoff prompts, and UAT checklist. | Team leads & teammates picking a track |
| **[docs/VERIFICATION_CHECKLIST.md](./VERIFICATION_CHECKLIST.md)** | **Technical Definition of Done & Contract Audit** — Universal build/security gates, full API route checklist, per-task binary checks (`T-01`–`T-16`), and "Audit My Work" AI prompt. | **Everyone before marking a task `Done`** |
| **[docs/PROGRESS_LOG.md](./PROGRESS_LOG.md)** | Session-by-session milestone log, verified test evidence, and exact next-session resume checklist. | Anyone resuming work |
| **[docs/PHASE_PLAN.md](./PHASE_PLAN.md)** | The six-PR landing order for the remaining work that needs no Gemini key or hosting account (`PR-01` cleanup → `T-02` scoring rationale → `T-03` draft booth pools → `T-04` join cards → `T-15` local UAT & load), each with depends-on, file list, and unit/live/perf pass criteria. | Anyone picking up the next phase |
| **[docs/RESPONSIBLE_AI_AND_SCORING.md](./RESPONSIBLE_AI_AND_SCORING.md)** | One-page lecturer brief locking `DEFAULT_SCORING_CONFIG`, `SEED_TIERS`, worked examples, and the six Responsible AI pillars mapped to repo files (verified by `npx tsx scripts/verify-scoring-examples.ts`). | Lecturers, reviewers, and team leads |
| **[docs/BOOTH_CONTENT_PACK.md](./BOOTH_CONTENT_PACK.md)** | Reference table of all 18 draft booth questions (3 variants and 3 formats per booth), rubric weights, reference facts, and hint guidance, with the swap procedure for final booth details. | Content authors and booth leads |
| **[docs/BOOTH_FACT_SHEET_2027.md](./BOOTH_FACT_SHEET_2027.md)** | Verified, slide-cited ground-truth reference extracted from the NYPOH 27 Staff Briefing deck (all 29 slides, speaker notes, and high-res posters) plus deck typos and vendor-draft watchlist. | Content authors, booth leads, and admins |
| **[docs/EVENT_DAY_LOGISTICS.md](./EVENT_DAY_LOGISTICS.md)** | Event-day confirmation checklist for return room, return time, walk-back buffer, join code, public URL, and A4 volunteer card printing (`/admin/cards`). | Organizers, facilitators, and volunteers |
| **[PRODUCT.md](../PRODUCT.md)** | Confirmed product truth, target surfaces, non-negotiable constraints, and visual design scope for Discovery Quest. | Designers, frontend devs, and AI agents |
| **[DESIGN.md](../DESIGN.md)** | Built **Well-Traveled Passport** design system: color tokens, typography (`Cinzel`, `Manrope`, `JetBrains Mono`), guilloché/stage patterns, diploma stamps, and accessibility rules. | Frontend devs and UI reviewers |

---

## 7. For Teammates Using AI Coding Agents

Want your AI assistant (Antigravity, Claude Code, Cursor, Windsurf, Copilot) to understand the whole project so you can ask it anything? Paste this first:

```text
Read docs/START_HERE.md, AGENTS.md, docs/PRD.md, docs/TSD.md, docs/IMPLEMENTATION_PLAN.md, and docs/VERIFICATION_CHECKLIST.md completely.
Summarize the v2 architecture, current repo state, and wait for me to tell you which phase or track (Phase 1 or Track A/B/C/D/E) we are working on before editing any code.
```

When you're ready to build, pick an unassigned track from **[docs/IMPLEMENTATION_PLAN.md §4](./IMPLEMENTATION_PLAN.md#4-parallel-developer--agent-tracks--file-ownership-matrix)** and paste its ready-to-use prompt from **§5** directly into your agent. Before marking a task `Done`, run the **"Audit My Work"** prompt in **[docs/VERIFICATION_CHECKLIST.md §1](./VERIFICATION_CHECKLIST.md#1-how-to-use-this-file--audit-my-work-ai-prompt)** so your AI checks every API route, DB write, and build gate.
