# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: Prospective secondary school students (roughly 15 to 17 years old) visiting Nanyang Polytechnic School of Information Technology (SIT) Open House 2027 on personal smartphones (360px to 430px viewports) while walking between indoor atrium and classroom booths, then gathering in the starting room for prize awarding.
- Secondary: Student facilitators and booth staff running sessions, live player rescue, grading overrides, prize verification, and waiting-room party games on desktop/tablet (`/admin/*`) and a shared 16:9 starting-room projector TV (`/admin/projector`).

## Product Purpose
Discovery Quest turns NYP SIT Open House 2027 into an interactive mobile Cluedo scavenger hunt and waiting-room social party arena. Visitors scan a room QR or enter a 6-character code, start their personal countdown only when ready after refreshments, explore physical SIT diploma booths (`C43`, `C54`, `C35`, `C85`, `C36`, `C24`), answer anti-copying quiz variants across five phone-friendly formats, receive transparent rubric-graded AI feedback, and play live TV + phone party games (*Death by AI*) while waiting for prize awarding. Success means visitors genuinely enjoy exploring booths, never lose progress to phone drops, and always read their timer, return room, and 4-digit ID at a glance.

## Positioning
Combines staggered self-started personal timers capped to a hard room return cutoff, anti-copying multi-variant booth pools (3 variants per booth), explainable Responsible AI grading ("Why I got this score" with evidence quotes, Singlish fairness, and facilitator recourse) separated strictly from deterministic TypeScript scoring math, 4-layer Admin Rescue, and Jackbox-style waiting-room TV + phone party games on serverless polling.

## Operating Context
- Bright indoor campus atrium and classroom lighting during Open House day; students hold phones one-handed over campus 4G/Wi-Fi.
- Starting room (e.g. Auditorium L301) runs a 16:9 projector TV (`/admin/projector`) switching between room join/countdown telemetry and live *Death by AI* rounds.
- Outside volunteers carry printed A4 join cards generated from `/admin/cards`.
- Redesign scope confirmed by user: participant quest screens (`/`, `/play`, `/play/questions/[assignmentId]`, `/play/summary`), waiting-room phone controller (`/play/party`), and Room TV projector (`/admin/projector`). Staff operations console (`/admin/*` except projector, including `/admin/cards` A4 print) remains utilitarian and untouched in layout/function.

## Capabilities and Constraints
- Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS v4, `lucide-react`, `qrcode.react`, Drizzle + Turso (`@libsql/client`), `@google/genai` (`gemini-4-hydrogen`).
- Mobile tap targets must remain `>= 44px`, zero horizontal overflow at `360px` width, touch fallbacks kept for `drag_match` (tap-to-pair) and `drag_order` (Up/Down buttons), and zero double-submit bugs.
- Personal countdown timer (`clockOffsetMs`), Return Room location/deadline, and 4-digit Player ID must stay unmistakable in bright campus lighting.
- Players cannot pause their own timer; clues stay hidden while `runStatus === "not_started"`; `secretConfigJson` and `aiHintContext` never reach client components; waiting-room party games never penalize quest scores or insert into `ai_hint_usages`.
- Undecided / pending external inputs: real SIT booth facts (`T-03`), confirmed event-day return room/time values (`T-04`), real `GEMINI_API_KEY` live checks (`T-15`), extra waiting-room party games (`T-01`/`T-14`), and Vercel + Turso production deployment (`T-16`).

## Brand Commitments
- No binding institutional NYP or SIT brand guidelines restrict the visual direction; NYP AI is free to establish an original Discovery Quest visual identity while preserving factual NYP SIT Open House 2027 naming and copy.

## Evidence on Hand
- Working v2 application on `main` (`fd1db1d`) with 18 draft questions (`docs/BOOTH_CONTENT_PACK.md`), locked scoring & RAI rationale (`docs/RESPONSIBLE_AI_AND_SCORING.md` verified by `scripts/verify-scoring-examples.ts`), printable `/admin/cards` (`docs/EVENT_DAY_LOGISTICS.md`), local UAT (`scripts/uat-local.mjs`), and local load harness (`scripts/load-test.mjs`).
- Do not fabricate real booth photos, student testimonials, or confirmed event times where currently marked `TBD`.

## Product Principles
- Glanceability under bright indoor light beats ornamental clutter: timer, return deadline, and 4-digit ID are always immediate.
- Tactile game feel without losing trust: the quest feels playful and alive for 15 to 17 year olds while rubric scores and rescue tools stay transparent and clear.
- One-handed mobile speed: every interaction works effortlessly on a 360px phone over spotty campus 4G.
- Cohesive phone-to-TV energy: personal phone play and shared Auditorium TV party rounds belong to the same world.

## Accessibility & Inclusion
- WCAG AA contrast (`>= 4.5:1` body, `>= 3:1` large text and UI boundaries) under bright campus lighting.
- Minimum `44px` interactive tap targets, full keyboard focus visibility, `prefers-reduced-motion` compliance, and non-drag fallbacks on matching/ordering questions.
