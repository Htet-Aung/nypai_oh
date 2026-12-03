# Discovery Quest (`nypai_oh`)

**Discovery Quest** is a mobile-first, interactive Cluedo-style scavenger hunt web application built by **NYP AI** for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**.

Prospective students scan a QR code during the Open House talk, join a live 45-minute session via a Kahoot-style session code, explore SIT's **6 diploma/programme booths** (`C43`, `C54`, `C35`, `C85`, `C36`, `C24`) and campus showcases, optionally ask a **Gemini AI Hint Assistant** for nudges, and unlock tiered rewards verified at the Lucky Draw booth via a simple **4-digit Player ID**.

---

## Documentation Index (Start Here!)

This repository is structured for seamless **multi-developer + AI agent ("vibe coding") collaboration**. Read these documents before writing code:

| Document | Purpose |
| :--- | :--- |
| **[AGENTS.md](./AGENTS.md)** | Mandatory rules, tech-stack locks, and 7 non-negotiable architectural invariants for AI coding agents (Antigravity, Cursor, Claude Code, Windsurf, Copilot). |
| **[docs/PRD.md](./docs/PRD.md)** | **Product Requirements Document** — Event schedule, user personas, end-to-end player/booth/admin screen specs, SIT course details, AI hint threshold rules, and reward-tier logic. |
| **[docs/TSD.md](./docs/TSD.md)** | **Technical Specification Document** — Architecture diagrams, exact folder tree, Drizzle + SQLite (WAL) schema, REST API contracts, server-clock sync, `@google/genai` patterns, and pluggable mini-game interfaces. |
| **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)** | **Implementation Plan & Parallel Agent Guide** — Phased build order, 4 conflict-free parallel developer tracks, file-ownership matrix, and ready-to-paste kickoff prompts for teammates' AI agents. |

---

## Confirmed Tech Stack

* **Web App (Full-Stack):** Next.js 15 (App Router) + React 19 + TypeScript 5 (`strict`)
* **Styling & UI:** Tailwind CSS v4 + `lucide-react` + `qrcode.react`
* **Database:** Local SQLite (`better-sqlite3` in **WAL mode**) + **Drizzle ORM** (`./data/quest.db` on the host laptop)
* **AI Engine:** Official Google GenAI SDK (`@google/genai >= 3.5.0`, GA `v1` Interactions API) with `gemini-4-hydrogen`
* **Validation:** `zod` + `nanoid`
* **Event-Day Hosting:** Host laptop running `next start` + **Cloudflare Tunnel (`cloudflared`)** for 4G/5G mobile visitors

---

## Quick Start (Once Phase 0 Is Scaffolded)

```bash
# 1. Install dependencies (Windows PowerShell note: use npm.cmd if .ps1 scripts are blocked)
npm install

# 2. Configure local environment variables
cp .env.example .env

# 3. Initialize local SQLite database & seed the 6 SIT courses + demo session
npm run db:push
npm run db:seed

# 4. Start development server
npm run dev
```

### Event-Day Production Mode
Never run `npm run dev` during live Open House sessions with 150+ concurrent visitors. Always run a production build:

```bash
npm run build
npm run start
# In a second terminal, expose to 4G/5G visitor phones:
cloudflared tunnel --url http://localhost:3000
```

---

## Contributing With AI Agents

1. Ensure **Phase 0** (`feat/phase-0-bootstrap`) is merged to `main` first.
2. Pick an unassigned track (`Track A`, `Track B`, `Track C`, or `Track D`) or a Wave 2 course mini-game module from **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)**.
3. Create your feature branch and paste the corresponding **Kickoff Prompt** from `docs/IMPLEMENTATION_PLAN.md §5` into your coding agent.
