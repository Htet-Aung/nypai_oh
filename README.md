# Discovery Quest (`nypai_oh`)

**Discovery Quest** is a mobile-first, interactive scavenger hunt and waiting-room party game platform built by **NYP AI** for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**.

Prospective students scan a QR code in the starting room (or from volunteers outside), enjoy refreshments, and tap **Start My Quest** on their own timing. Their personal timer runs against a hard room return cutoff so everyone finishes in time for prize awarding back in the starting room. Along the way, visitors explore SIT booths and campus showcases through **anti-copying multi-variant question pools** and **phone-friendly quiz formats** (`open_text` with explainable Gemini Responsible AI grading, `short_text`, `mcq`, `drag_match`, `drag_order`). Early finishers back in the starting room play facilitator-hosted **TV + phone party minigames** (starting with **Death by AI**) while waiting for everyone to return.

---

## Documentation Index (Start Here!)

This repository is structured for seamless **multi-developer + AI agent collaboration**. Read these documents in order before writing code:

| Document | Purpose |
| :--- | :--- |
| **[docs/START_HERE.md](./docs/START_HERE.md)** | **Onboarding & Handoff Guide (Read First!)** — TL;DR of v2, v1 → v2 changes, confirmed vs. TBD scope, current repo branch status, and copy-paste AI agent orientation prompt. |
| **[AGENTS.md](./AGENTS.md)** | Mandatory rules, tech-stack locks, forbidden legacy SDKs/models, and **8 non-negotiable architectural invariants** for AI coding agents. |
| **[docs/PRD.md](./docs/PRD.md)** | **Product Requirements Document (v2.0)** — Staggered timing & hard room cutoff, SIT booth pools, player/staff/TV screens, Admin Rescue flows, Responsible AI scoring math, and Waiting-Room party games. |
| **[docs/TSD.md](./docs/TSD.md)** | **Technical Specification & Architecture Design Document (TSD / ADD v2.0)** — Architecture diagrams, exact folder tree, Drizzle + Turso (`@libsql/client`) schema, REST API contracts, `@google/genai` grading/hint patterns, and pluggable question & party-game interfaces. |
| **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)** | **Implementation Plan & Parallel Agent Guide (v2.0)** — v1 → v2 file migration map, Phase 1 deliverables, 5 conflict-free parallel tracks (`A`–`E`), kickoff prompts for teammates' AI agents, and UAT checklist. |
| **[docs/VERIFICATION_CHECKLIST.md](./docs/VERIFICATION_CHECKLIST.md)** | **Technical Verification & Contract Audit Checklist** — Universal tech gates, master API/route audit table, per-task checks (`T-01`–`T-16`), and "Audit My Work" AI prompt. |

---

## Confirmed Tech Stack

* **Web App (Full-Stack):** Next.js 15+ (App Router) + React 19 + TypeScript 5 (`strict`)
* **Styling & UI:** Tailwind CSS v4 + `lucide-react` + `qrcode.react`
* **Database:** Turso / libSQL (`@libsql/client`) + **Drizzle ORM** (`file:./data/quest.db` locally in dev; hosted Turso `libsql://` in production)
* **AI Engine:** Official Google GenAI SDK (`@google/genai >= 3.5.0`, GA `v1` Interactions API) with `gemini-4-hydrogen` *(or `gemini-3.5-flash-lite`)*
* **Validation:** `zod` + `nanoid`
* **Event-Day Hosting:** **Vercel** (Next.js serverless) + **Turso** (managed libSQL over HTTPS) — always-on 24/7 with zero sleep/inactivity pause

---

## Quick Start

```bash
# 1. Install dependencies (Windows PowerShell note: use npm.cmd if .ps1 scripts are blocked)
npm install

# 2. Configure local environment variables
cp .env.example .env

# 3. Initialize local SQLite/libSQL database (`file:./data/quest.db`) & seed demo booths/variants/session
npm run db:push
npm run db:seed

# 4. Start development server
npm run dev
```

### Event-Day Production Mode (Vercel + Turso)
Never run `npm run dev` for live Open House sessions. Deploy to **Vercel** connected to a free **Turso** database:

1. Create a Turso database (`turso db create nypai-oh`) and token (`turso db tokens create nypai-oh`).
2. Push schema & seed the production Turso database once from your terminal:
   ```bash
   TURSO_DATABASE_URL="libsql://<your-db>.turso.io" TURSO_AUTH_TOKEN="<token>" npm run db:push
   TURSO_DATABASE_URL="libsql://<your-db>.turso.io" TURSO_AUTH_TOKEN="<token>" npm run db:seed
   ```
3. Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `SESSION_SECRET`, `ADMIN_PASSWORD`, `BOOTH_PIN`, and `GEMINI_API_KEY` in Vercel Project Environment Variables and deploy.

---

## Contributing With AI Agents

1. Read **[docs/START_HERE.md](./docs/START_HERE.md)** first so you know what is already implemented (`feat/admin-and-booth`) vs. what Phase 1 upgrades to v2.
2. Ensure **Phase 1** (v2 Schema, Types & Core Engines) is completed on `main` before parallel tracks start.
3. Pick an unassigned track (`Track A`–`Track E`) from **[docs/IMPLEMENTATION_PLAN.md §4](./docs/IMPLEMENTATION_PLAN.md#4-parallel-developer--agent-tracks--file-ownership-matrix)** and paste the matching **Kickoff Prompt** from **§5** into your coding agent.
