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
| **Exact Scoring Weights & Points→Prize Rule** | **TBD (Configurable)** | Proposed math model is in [PRD.md §6](./PRD.md#6-explainable-llm-grading-scoring-math--responsible-ai-requirements) & [TSD.md §9](./TSD.md#9-explainable-llm-grading-deterministic-scoring-engine--googlegenai-patterns), stored as data-driven `scoringConfigJson` so lecturer/team can adjust without code changes. |
| **Waiting-Room Bonus Points** | **TBD (Default 0)** | Party games default to non-scoring (`0` quest pts), with an optional configurable bonus toggle if the team later decides to award small points. |
| **Additional Waiting-Room Minigames** | **TBD (Later)** | **Death by AI** (TV + Phones) is confirmed as Game #1. More non-slop turn-based games will be brainstormed later and plugged into `src/modules/party-games/`. |

---

## 4. What's Already Built & Working So Far (Now on `main`)

Everything built so far is merged onto **`main`** (you can pull `main` and branch off it, or work directly on `main`—just coordinate file ownership). You or your AI agent can also run `git log --stat -n 5` to inspect the exact commits.

### Already Implemented & Working Today (v1 Baseline)
1. **Next.js 15 + React 19 + Tailwind v4 + Turso/Drizzle Stack:**
   * `src/db/index.ts` (`@libsql/client` supporting local `file:./data/quest.db` and remote Turso `libsql://`), `next.config.ts`, `drizzle.config.ts`, `src/env.ts`, and `/api/health`.
2. **Dual-Role Staff Auth & Route Protection:**
   * `src/lib/auth/staff-auth.ts`, `src/middleware.ts`, and `/admin/login`.
   * `ADMIN_PASSWORD` grants full `admin` access; `BOOTH_PIN` grants `booth` role strictly restricted to `/admin/verify` and verification APIs.
   * Local dev credentials (`.env.example`): `ADMIN_PASSWORD="nyp-sit-admin-change-me"` (fallback `nyp-sit-admin-dev` if `.env` unset) and `BOOTH_PIN="2027"`.
3. **Full v1 Admin, Projector & Booth Verification Suite (UI + APIs):**
   * **`/admin`** — Sessions dashboard & live telemetry (`SessionsDashboard.tsx`, `/api/admin/sessions/**`).
   * **`/admin/config`** — Clues & Reward Tiers visual editors (`CluesEditor.tsx`, `TiersEditor.tsx`, `/api/admin/clues/**`, `/api/admin/tiers`).
   * **`/admin/logs`** — Searchable Participants, Submissions, AI Messages & Audit Logs + UTF-8 BOM CSV exports + full JSON DB snapshot backup (`LogsDashboard.tsx`, `/api/admin/logs/**`, `/api/admin/backup`).
   * **`/admin/projector`** — Fullscreen 16:9 Conference Room QR + Join Code + Countdown (`ProjectorDisplay.tsx`).
   * **`/admin/verify`** — Fast 4-digit Player ID lookup, tier verification & Claim/Undo (`VerifyLookupWorkspace.tsx`, `/api/admin/verify/**`).
4. **Ready-to-Test Seeded Demo Data (`npm run db:push` + `npm run db:seed`):**
   * 6 SIT courses (`C43`, `C54`, `C35`, `C85`, `C36`, `C24`), 4 reward tiers, 2 demo sessions (`SIT27A` active, `LOBBY1` lobby), and 3 mock players (`#1042` Alex Tan Gold, `#2088` Priya Nair already claimed, `#3019` Ryan Lim over AI cap).

### What Is NOT Built Yet (Next Up for v2)
* **Phase 1 (Do First):** Upgrade `src/db/schema.ts`, `src/types/**`, `src/db/seed.ts`, and `src/lib/game/**` from v1 to v2.
* **Tracks A–E:**
  * Participant APIs & Mobile Player UI (`/play/**`, `/api/state`, `/api/sessions/**`, `/api/questions/**`) — plus merging any incoming UI teammate PR cleanly (zero overlapping files with the existing admin code).
  * Upgrading existing `/admin/**` & `/api/admin/**` to v2 (Staggered Room Cutoff controls, Player Pause/Rescue Run modal, Booth/Variant/Rubric CMS, Flagged Grades override queue).
  * Gemini Responsible AI Grader & Anti-Spoiler Hints (`src/lib/ai/**`).
  * Waiting-Room TV + Phone Party Games (*Death by AI* in `src/modules/party-games/`, `/play/party`, `/admin/party`).

> **Important:** The existing files in `src/` reflect the **v1 schema and admin APIs**. **Phase 1** in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) upgrades `src/db/schema.ts`, `src/types/**`, `src/db/seed.ts`, and core `src/lib/game/**` to v2 first so all parallel tracks (`A`–`E`) compile cleanly.

---

## 5. Documentation Map (Read Order)

| Document | What It Covers | Who Needs It |
| :--- | :--- | :--- |
| **[AGENTS.md](../AGENTS.md)** | Hard tech-stack rules, forbidden legacy packages/models, and **8 non-negotiable architectural invariants**. | **Every AI agent** (loaded automatically by tools that read `AGENTS.md`) |
| **[docs/PRD.md](./PRD.md)** | Product Requirements Document (v2.0): event timeline, staggered timer math, booth pools, mobile screens, Admin Rescue, Responsible AI scoring requirements, Death by AI party game. | Product, UI, Backend, AI, Admin devs |
| **[docs/TSD.md](./TSD.md)** | Technical Specification & Architecture Design Document (**TSD / ADD v2.0**): full Drizzle schema, REST API contracts, timer & rescue math, `@google/genai` grading/hint code, pluggable question & party-game interfaces. | All developers & AI agents |
| **[docs/IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)** | v1 → v2 migration map, Phase 1 foundation steps, 5 conflict-free parallel tracks (`A`–`E`), copy-paste AI kickoff prompts, and UAT checklist. | Team leads & teammates picking a track |

---

## 6. For Teammates Using AI Coding Agents

Want your AI assistant (Antigravity, Claude Code, Cursor, Windsurf, Copilot) to understand the whole project so you can ask it anything? Paste this first:

```text
Read docs/START_HERE.md, AGENTS.md, docs/PRD.md, docs/TSD.md, and docs/IMPLEMENTATION_PLAN.md completely.
Summarize the v2 architecture, current repo state, and wait for me to tell you which phase or track (Phase 1 or Track A/B/C/D/E) we are working on before editing any code.
```

When you're ready to build, pick an unassigned track from **[docs/IMPLEMENTATION_PLAN.md §4](./IMPLEMENTATION_PLAN.md#4-parallel-developer--agent-tracks--file-ownership-matrix)** and paste its ready-to-use prompt from **§5** directly into your agent.
