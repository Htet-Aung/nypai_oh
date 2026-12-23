# Product Requirements Document (PRD) — Discovery Quest (v2.0)

| Metadata | Details |
| :--- | :--- |
| **Project Name** | **Discovery Quest** (NYP SIT Open House 2027 Scavenger Hunt & Waiting-Room Party Platform) |
| **Repository** | `https://github.com/Htet-Aung/nypai_oh` |
| **Organizing Team** | NYP AI (for School of Information Technology, Nanyang Polytechnic) |
| **Stakeholders** | NYP AI Lecturer, Mr Bobby & NYP SIT Open House 2027 Committee |
| **Status** | v2.0 Locked Architecture — Ready for Phase 1 & Parallel Build |
| **Companion Docs** | [START_HERE.md](./START_HERE.md) · [AGENTS.md](../AGENTS.md) · [TSD.md](./TSD.md) · [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) · [VERIFICATION_CHECKLIST.md](./VERIFICATION_CHECKLIST.md) |

---

## 1. Executive Summary, Core Objectives & Scope

**Discovery Quest** is a mobile-first web application built for **Nanyang Polytechnic (NYP) School of Information Technology (SIT) Open House 2027**.

During Open House, prospective students (O-Level / JAE / EAE visitors and friends) gather in the **Starting Room** for a briefing, scan a QR code (or enter a 6-character session code), and head out for **refreshments**. Instead of a synchronized whole-room countdown, participants start their quest **at their own timing** whenever they are ready—backed by a **hard room return deadline** so everyone gets back to the starting room on time for prize awarding.

Clues lead participants physically across **existing SIT booths and campus showcases** (article walls, student project displays, diploma booths, and booth volunteers). We do **not** build custom per-booth mini-games for quest clues; instead, every booth holds a **pool of multiple question variants** answered through **simple, phone-friendly formats** (`open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`). Open-ended written answers are evaluated by Gemini using **Responsible AI explainable rubric grading**, combined deterministically with completion, staggered-fair speed, and AI-hint usage into a transparent points score.

Participants who finish early and return to the starting room play facilitator-hosted **live TV + phone party minigames** (starting with **Death by AI**) while waiting for the rest of the cohort.

### Core Objectives
1. **Drive authentic booth exploration:** Clues require visitors to read campus displays (e.g., an Article Wall) or speak with SIT booth volunteers, rather than guessing from their seats.
2. **Prevent group copying & booth bottlenecks:** Assign each player a different question variant from each booth's pool in a shuffled booth order.
3. **Support staggered real-world schedules:** Let visitors eat/rest first, start when ready, see clear *"Start Soon"* nudges as the hard cutoff approaches, and always know which room to return to.
4. **Ensure zero-frustration resilience:** Recover disconnected players seamlessly, and give Admins full rescue controls (pause/resume/+time, 1-click reconnect QR, or spin up a fresh rescue run with pre-seeded points/solved count and a custom remaining timer).
5. **Deliver Responsible AI grading:** Grade open-ended answers on depth vs. surface-level responses with transparent evidence quotes, human-readable score math, Singlish/typo fairness, prompt-injection resilience, and facilitator override.
6. **Keep early finishers engaged:** Provide genuinely fun, non-slop waiting-room party games using the room TV + phones, launched freely by the facilitator with no hard player-count lockouts.

### Confirmed vs. Pending (TBD) Scope

| Area | Status | Notes |
| :--- | :--- | :--- |
| Staggered self-start + hard room return cutoff | **Confirmed** | Clues hidden until Start; personal timer capped by room cutoff; players cannot pause (Admin can). |
| Multi-variant booth pools & 5 phone quiz formats | **Confirmed** | `open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`. |
| 4-layer disconnect recovery + Admin Fresh Rescue Run | **Confirmed** | Includes pre-seeded points/solved count, excluded booths, and custom timer (e.g. `14m`). |
| Responsible AI rubric grading + deterministic math | **Confirmed** | LLM outputs structured criteria/quotes/flags; backend TS computes all points. |
| Waiting-room TV + phone party games (*Death by AI*) | **Confirmed** | Facilitator controls from Admin; soft recommended player counts only (no hard lockouts). |
| Exact SIT booth details & final question sets | **TBD (Later)** | Booth details aren't finalized yet; ship placeholder booths/variants and edit via Admin CMS later. |
| Exact scoring weights & Points → Prize rules | **TBD (Later)** | Configurable `scoringConfigJson` and `reward_tiers` ready for lecturer/team sign-off. |
| Waiting-room bonus points & additional party games | **TBD (Later)** | Party games default to `0` quest points; extra games to be brainstormed and plugged in later. |

---

## 2. Event Flow, Staggered Timing & Hard Room Return Cutoff

```mermaid
flowchart TD
    A["Starting Room Briefing\nScan Room QR or Enter 6-Char Code"] --> B["Refreshments Break\nVolunteers Outside Also Carry QR + Code"]
    B --> C{"Player Ready to Begin?"}
    C -- "Not Yet" --> D["Pre-Start Screen (/play)\nClues Hidden | Shows Return Room\nShows Start-Soon Warning if Late"]
    D --> C
    C -- "Taps 'Start My Quest'" --> E["Active Run\nPersonal Timer = min(Duration, HardCutoff - Now)\nShuffled Booths + Variant Assignment"]
    E -- "Disconnects" --> F["4-Layer Recovery\nAuto-Token / 3-Field / Admin QR / Fresh Rescue Run"]
    F --> E
    E -- "All Solved OR Personal Timer Ends" --> G["Summary & Return Pass (/play/summary)\nShows Return Room + 4-Digit ID + Points"]
    G --> H["Back in Starting Room\nWaiting-Room TV + Phone Games (Death by AI)\n-> Prize Awarding"]
```

### Operational Timing Rules
1. **Joining vs. Starting:**
   * Visitors scan the Starting Room projector QR (or join via **outside volunteers** holding the QR + 6-character code for latecomers or reconnects).
   * Joining places the player in `runStatus = 'not_started'`. **Questions and clues remain completely hidden** until the player explicitly taps **Start My Quest**.
2. **No Player Pause (Admin-Only Pause):**
   * Once started, a player **cannot pause** their own timer.
   * Admins **can** pause, resume, or adjust an individual player's timer (e.g., if an app crash or technical issue costs them time).
3. **Hard Room Return Cutoff & Dynamic Timer Capping:**
   * Each room session configures:
     * `playerDurationMinutes` — standard run length (e.g., `45` or `30` mins).
     * `returnRoomLocation` — exact room/venue name to return to for prize awarding (e.g., `"SIT Block L, Level 3 — Auditorium L301"`).
     * `returnByAt` — hard wall-clock deadline when everyone **must** be back in the room (e.g., `5:30 PM`).
     * `walkBackBufferMinutes` — buffer subtracted before `returnByAt` so players have time to walk back (e.g., `15` mins).
     * `hardPlayCutoffAt` = `returnByAt - walkBackBufferMinutes * 60_000` (e.g., `5:15 PM`).
   * When a player taps **Start My Quest** at `now`:
     $$\text{runEndsAt} = \min(\text{now} + \text{playerDurationMinutes} \times 60{,}000,\ \text{hardPlayCutoffAt})$$
   * **Worked Example:** Suppose `returnByAt = 5:30 PM`, `walkBackBufferMinutes = 15` (`hardPlayCutoffAt = 5:15 PM`), and `playerDurationMinutes = 45`.
     * A player who starts at `4:15 PM` gets the full **`45` minutes** (ends at `5:00 PM`).
     * A player who finishes eating and starts at **`4:45 PM`** gets **`30` minutes** (ends at **`5:15 PM`**, leaving `15` minutes to walk back to the starting room by `5:30 PM`).
   * If `now >= hardPlayCutoffAt`, new self-starts are blocked unless an Admin provisions a rescue/override.
4. **"Start Soon" Warnings:**
   * Let `latestFullRunStartAt = hardPlayCutoffAt - playerDurationMinutes * 60_000` (e.g., `4:30 PM` in the example above).
   * On the Pre-Start screen:
     * Within `10` minutes of `latestFullRunStartAt` (e.g., `4:20 PM–4:30 PM`): **Amber notice** — *"Start within Xm to get your full 45-minute timer before the 5:15 PM play cutoff."*
     * Past `latestFullRunStartAt` (`4:30 PM–5:15 PM`): **Urgent warning** — *"Starting now gives you XX mins (instead of 45 mins) so you can return to [Room] by 5:30 PM."*
5. **Return-to-Room Guidance:**
   * `returnRoomLocation` and `returnByAt` are visible on the Pre-Start screen, the Quest Hub header/footer, and prominently on `/play/summary` when the player finishes or times out.
6. **Strict Submission Cutoff:**
   * Submissions after `player.runEndsAt` (while `runStatus === 'running'`) are rejected with `403 TIME_EXPIRED`.

---

## 3. SIT Booths, Question Pools & Phone-Friendly Formats

### 3.1 Anti-Copying Multi-Variant Booth Pools
* Instead of 1 fixed question per course, the system models **`Booths`** (physical locations/stations across SIT) and **`Questions`** (multiple variants belonging to each booth).
* Example clue & question styles (customizable once booth details are finalized):
  * *Observation:* *"At the Article Wall near [Booth], which article discusses how AI detects deepfake audio?"*
  * *Volunteer interaction:* *"Talk to a booth volunteer at the Cybersecurity station and ask what the main selling point of C54 is—explain it in your own words."*
  * *Display / Demo inspection:* *"Order the steps shown on the C85 cloud deployment poster from first to last."*
* **Per-Player Assignment:**
  * When a player joins, the server deals **1 question variant per active booth** (balanced round-robin across variants so no single variant gets overused) and shuffles the player's booth display order deterministically.
  * Result: Two friends walking together may visit the same booth, but **get different questions** and visit booths in a **different recommended order**.

### 3.2 Five Phone-Friendly Question Formats
All formats are built for `360px–430px` phone screens, `>= 44px` tap targets, zero prior coding knowledge, and spotty 4G resilience:

| Type Slug | Name | Grading Method | Mobile UX & Anti-Spam |
| :--- | :--- | :--- | :--- |
| `open_text` | **Open-Ended Written Answer** | **Gemini Responsible AI Rubric** | Multi-line textarea (`<= 500` chars) with autosaved local draft; rewards specific, in-depth answers over generic ones; returns criteria breakdown + feedback. |
| `short_text` | **Short Answer / Keyword** | Deterministic normalized match | Single-line input (case/punctuation insensitive); cooldown after repeated wrong tries. |
| `mcq` | **Kahoot-Style Multiple Choice** | Deterministic option check | 2–6 large tap cards; wrong guess triggers a short `5s` server-enforced cooldown to prevent blind A-B-C-D tapping. |
| `drag_match` | **Match Pairs** | Deterministic pair map | Left/right items; supports **both** drag-and-drop and **tap-to-pair** accessibility fallback on mobile Safari/Chrome. |
| `drag_order` | **Sequence Ordering** | Deterministic order check | Reorderable step cards; supports **both** drag handles and **Up / Down arrow buttons** for reliable mobile touch control. |

### 3.3 The 6 Official SIT Courses (Reference Data for Booths & Post-Quest Takeaway Cards)
Exact booth numbers/locations and real questions will be filled in via Admin CMS once provided. Meanwhile, the 6 official SIT programmes remain seeded for realistic demos and post-quest takeaway cards on `/play/summary`:

| Code | Programme Name | 2026 JAE ELR2B2-C | Planned Intake | Official NYP URL |
| :--- | :--- | :--- | :--- | :--- |
| **`C43`** | **Diploma in Applied AI & Analytics** | `7 – 10` pts | `65` | [Course Page](https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-applied-AI-analytics) |
| **`C54`** | **Diploma in Cybersecurity & Digital Forensics** | `3 – 11` pts | `85` | [Course Page](https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-cybersecurity-digital-forensics) |
| **`C35`** | **Diploma in Business & Financial Technology** | `6 – 14` pts | `126` | [Course Page](https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-business-financial-technology) |
| **`C85`** | **Diploma in Computing** | `6 – 26` pts | `108` | [Course Page](https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-computing) |
| **`C36`** | **Common ICT Programme** | `5 – 18` pts | `152` | [Course Page](https://www.nyp.edu.sg/student/study/schools/information-technology/common-ICT-programme) |
| **`C24`** | **Common Business & Technology Programme** *(Joint: SBM, SEG, SIT)* | `5 – 16` pts | `100` | [Course Page](https://www.nyp.edu.sg/student/study/common-programmes/business-technology) |

*(Optional extra booths such as Student Achievements, Article Wall, or Internships can be added anytime in Admin CMS without code changes.)*

---

## 4. User Personas

| Persona | Device & Context | Primary Goals | Key Pain Points to Solve |
| :--- | :--- | :--- | :--- |
| **1. Prospective Student (Player)** | Personal smartphone (iOS Safari / Android Chrome) over 4G/5G or campus Wi-Fi | Join smoothly, eat first, start when ready, explore SIT booths, get fair/clear AI scores, play fun waiting-room games | Losing session when switching tabs/apps, unclear return deadlines, feeling confused by opaque AI grading, boredom while waiting back in the room |
| **2. Room Facilitator / IC** | Host laptop + Room TV/Projector | Display QR & room return deadline, monitor who's still out vs. back, launch waiting-room TV games (`Death by AI`) for whoever is in the room | Early finishers getting bored; needing flexibility to launch any game regardless of exact headcount |
| **3. Outside Volunteer** | Printed card or phone showing room QR + 6-char code | Help latecomers join or disconnected students re-enter their recovery credentials | Students leaving the starting room before scanning or accidentally closing an in-app QR browser |
| **4. Admin / Tech Support** | Host laptop (`/admin`) | Pause/extend stuck players' timers, 1-click reconnect QR, provision fresh rescue runs with pre-seeded points & custom time, edit booth questions/rubrics, review flagged AI grades | Edge cases where a student's phone dies or session cannot be resumed mid-quest |
| **5. Prize / Verification Helper** | Tablet/laptop (`/admin/verify` via `BOOTH_PIN`) | Look up 4-digit Player ID or scan summary, verify score/tier, mark prize claimed without double-claims | Queues during prize awarding, accidental destructive admin actions |

---

## 5. End-to-End Screen Requirements

### 5.1 Participant Screens (Mobile-First, `360px–430px`)

* **P1 — Join / Resume / Recover (`/`):**
  * Inputs: `Session Code` (6-char uppercase, auto-filled via `?code=...`) and `Nickname` (`2–24` chars).
  * Shows **"Resume as [Nickname] (#4821)"** banner if a valid local token exists.
  * **"Lost your tab? Recover with 4-digit ID + Nickname"** drawer (also handles magic recovery tokens `?recover=...` generated by Admin).
* **P2 — Pre-Start Ready Screen (`/play` when `runStatus === 'not_started'`):**
  * **Questions/clues are NOT shown yet.**
  * Displays: Player's **4-Digit ID (`#4821`)**, Return Room banner (*"Return to [Location] by [Time]"*), **Start-Soon warning** (normal / amber / urgent), expected personal duration if started right now (e.g., `45 mins` or capped `30 mins`), and a large **"Start My Quest"** button (with brief confirmation so nobody taps it accidentally during lunch).
* **P3 — Active Quest Hub (`/play` when `runStatus === 'running' | 'paused'`):**
  * **Sticky Top Bar:** Server-synced personal countdown (`MM:SS`, amber `<10m`, pulsing red `<3m`, or `"PAUSED BY ADMIN"` banner if paused), **Current Points**, and `#4821` badge.
  * **Return Room Reminder Strip:** Always shows where and by what time to return.
  * **Shuffled Booth Cards:** Shows assigned booth cards (status: `Unsolved` / `Graded: 85/100` / `Pending Review` / `Used AI Hint`). Tapping opens the player's unique assigned question variant.
  * **Early Finish Button:** *"I'm Done — Go to Return Pass & Waiting-Room Games"*.
* **P4 — Question & Explainable Feedback Screen (`/play/questions/[assignmentId]`):**
  * Renders booth location hint, narrative clue, and `<QuestionRenderer />` (`open_text`, `short_text`, `mcq`, `drag_match`, `drag_order`).
  * **Explainable Result Card (especially for `open_text`):**
    * Total points earned on this question + exact breakdown (`Base × Quality × AI Hint Factor`).
    * Rubric criteria checklist with **Depth Band** (`In-Depth`, `Specific`, `Generic`, `Off-Topic`), exact **evidence quote** from the student's answer, **reason**, and constructive **improvement tip**.
    * **"Flag Score for Facilitator Review"** button (marks `flagStatus = 'player_flagged'` so an Admin can inspect and override if needed).
  * **AI Hint Drawer:** First-time confirmation warning before counting 1 AI-assisted question; follow-up nudges on the same question incur no extra AI-hint penalty.
* **P5 — Ending Summary & Return-to-Room Pass (`/play/summary`):**
  * Triggered when all questions are completed, `runEndsAt` expires, or player finishes early.
  * Prominent **Return-to-Room Banner** (*"Please head back to [Room] for Prize Awarding!"*), giant **4-Digit Player ID**, live ticking server clock, **Total Points + Breakdown** (Questions, Completion Bonus, Time Bonus, Admin Rescue/Bonus), **Courses Discovered** takeaway cards with NYP URLs, and a prominent **"Join Waiting-Room Games"** button (`/play/party`).
* **P6 — Waiting-Room Party Game Phone Controller (`/play/party`):**
  * Connects to the active waiting-room party game in the player's session.
  * Shows current game title, TV-synced round status, and touch-friendly controller UI (e.g., survival prompt input & crowd voting in *Death by AI*).

### 5.2 Staff & Room TV Screens

* **A1 — Room TV / Projector (`/admin/projector`):**
  * **Default Mode:** Large QR code + 6-char Join Code + Room Return Deadline + live counts (`Joined`, `Exploring`, `Returned / Waiting in Room`).
  * **Party Game Mode:** Automatically switches to the **live TV Game View** (e.g., *Death by AI* crisis prompt, live submitted player count, dramatic AI survival reveals, and winner spotlight) whenever the facilitator launches a party game!
* **A2 — Admin Live Ops & Player Rescue Console (`/admin`):**
  * Room settings & controls: edit `returnRoomLocation`, `returnByAt`, `walkBackBufferMinutes`, `playerDurationMinutes`; extend room cutoff if needed.
  * **Live Players Table:** Search by `4-digit ID` or `Nickname`; view `runStatus` (`not_started` / `running` / `paused` / `ended` / `superseded`), remaining time, solved count, points, and current waiting-room presence.
  * **Per-Player Rescue Actions:**
    * **Pause / Resume** player's timer (freezes remaining time).
    * **Adjust Timer** (`+5m`, `+10m`, or custom minutes).
    * **1-Click Reconnect QR / Link** (re-binds their existing session onto a new phone/browser).
    * **Provision Fresh Rescue Run:** For unrecoverable sessions — enter `nickname`, `seededSolvedCount` (e.g., `3`), `seededPoints`, optional `excludedBoothIds` (so they don't repeat booths already visited), custom `remainingMinutes` (e.g., `14`), optional link to supersede the old player record, and mandatory `reason`. Generates an immediate scannable QR + 4-digit ID!
* **A3 — Booths, Question Pools & Rubric CMS (`/admin/config`):**
  * Manage **Booths** (`courseCode`, location hint, official NYP info) and **multiple Question Variants** per booth (including `open_text` rubrics, `boothReferenceFacts`, depth-band anchors, and `aiHintContext`).
* **A4 — Scoring Config, Prize Rules & Flagged Grades (`/admin/grading`):**
  * Configure `scoringConfigJson` weights & prize thresholds (TBD-ready).
  * Review queue of **`player_flagged`** or low-confidence LLM grades; inspect full student answer + AI reasoning + audit trail; **override points** with mandatory audit note.
* **A5 — Waiting-Room Party Game Control (`/admin/party`):**
  * Shows live count of players waiting/finished in room.
  * Pick any party game (*Death by AI*, etc.) with **soft recommended player count badges only** (never blocked from launching), click **Start Game**, advance rounds (`Prompt` → `Submit` → `AI Judging` → `Reveal` → `Vote` → `Next Round` / `End`), and toggle optional bonus points (`0` by default).
* **A6 — Logs, Responsible AI Audit & Exports (`/admin/logs`):**
  * Searchable Participants, Submissions (including rubric criteria & LLM audit metadata), AI Hint/Party transcripts, and Staff Audit Logs + UTF-8 BOM CSV & full JSON snapshot exports.
* **A7 — Prize Verification Lookup (`/admin/verify`):**
  * Accessible via `BOOTH_PIN` (`booth` role) or `admin`. 4-digit ID lookup showing verified points, solved count, prize tier, and 1-click **"Mark Claimed"** (plus Admin-only Undo).

---

## 6. Explainable LLM Grading, Scoring Math & Responsible AI Requirements

> **TBD Note:** Exact point weights, hint multiplier steps, and how total points map to Lucky Draw prizes/tiers are **configurable in `sessions.scoringConfigJson` and `reward_tiers`** so the lecturer and committee can finalize exact numbers without code changes.

### 6.1 Depth-Aware Open-Ended Grading (Rubric Bands)
Each `open_text` question defines hidden **`boothReferenceFacts`** and **weighted rubric criteria** (`secretConfigJson`) so Gemini distinguishes genuine booth learning from generic guesses:

| Depth Band | Quality Factor $q_i$ | Example Student Response (e.g., C54 Booth Question) |
| :--- | :---: | :--- |
| **Off-Topic / Empty / Spam** | `0.00` | *"idk"* or unrelated text |
| **Generic / Surface-Level** | `0.40 – 0.55` | *"Cybersecurity protects computers from hackers."* *(True in general, but shows zero booth specifics)* |
| **Specific** | `0.75 – 0.85` | *"C54 has a Cyber Experience Chamber demo showing how defenders detect phishing and network attacks."* |
| **In-Depth & Insightful** | `0.95 – 1.00` | *"The volunteer at the Cyber Experience Chamber showed live packet forensics and explained how C54 trains both offensive testing and SOC incident response."* |

### 6.2 Proposed Transparent Scoring Math (Configurable)
**Strict Rule:** Gemini outputs **only** structured rubric quality (`criteriaScores[]`, `q_raw in [0, 1]`, `depthBand`, `flags`, feedback). **Backend TypeScript** deterministically computes all scores:

1. **Per-Question Points ($Q_i$):**
   $$Q_i = \text{round}\big(M_i \times q_i \times H(h_i) \times A(t_i)\big)$$
   * $A(t_i)$: **Try Factor** for questions with a definite right answer ($1.00$, $0.75$, $0.50$, then $0.25$), so guessing repeatedly costs points. Always $1$ for `open_text`.
   * $M_i$: Max points for question $i$ (default `100`).
   * $q_i \in [0, 1]$: Quality factor (`1.0` for exact deterministic match; weighted rubric average for `open_text`, or `0` if wrong/off-topic).
   * $H(h_i)$: Bounded multiplicative **AI-Hint Factor** for using hints on question $i$ ($h_i = 0 \implies 1.00$; $h_i = 1 \implies 0.85$, configurable down to a floor such as `0.70`). Multiplicative scaling ensures a student who uses a nudge still earns meaningfully more for a deep answer (`100 * 1.0 * 0.85 = 85`) than a shallow one (`100 * 0.45 * 0.85 = 38`), and never goes negative.
2. **Completion Milestone Bonus ($B_{\text{complete}}$):**
   * Awarded if the player completes all assigned booths (or threshold $K$) before `runEndsAt` (e.g., `+100` pts, configurable).
3. **Staggered-Start-Fair Time Efficiency Bonus ($B_{\text{time}}$):**
   $$B_{\text{time}} = \text{round}\!\left(B_{\max} \times \frac{n_{\text{solved}}}{N} \times \max\!\left(0,\ 1 - \frac{t_{\text{elapsed}}}{T_{\text{allocated}}}\right)\right)$$
   * Uses the player's **own** $T_{\text{allocated}} = \text{runEndsAt} - \text{runStartedAt}$ (excluding Admin-paused duration) rather than a fixed `45m`, so a late starter capped to `30m` is **never penalized** for starting after refreshments.
   * Multiplied by $n_{\text{solved}} / N$ so submitting 1 weak answer in 30 seconds cannot farm speed points.
4. **Total Player Score ($S_{\text{total}}$):**
   $$S_{\text{total}} = \sum_{i} Q_i + B_{\text{complete}} + B_{\text{time}} + S_{\text{adminRescue}} + S_{\text{waitingRoom}}$$
   * $S_{\text{adminRescue}}$: Pre-seeded points from an Admin Rescue Run (default `0`).
   * $S_{\text{waitingRoom}}$: Optional waiting-room bonus (default `0` unless explicitly enabled).

### 6.3 Six Responsible AI Pillars (Mandatory)
1. **Transparency & Explainability:** Every LLM-graded answer shows a **"Why I got this score"** panel: criteria points earned, exact quote from the student's response supporting each criterion, feedback, and the deterministic math formula.
2. **Auditability:** Every grade saves `gradingAuditJson` (`modelName`, `promptVersion`, `rubricSnapshot`, `criteriaScores`, `flags`, `latencyMs`) for post-event review.
3. **Human-in-the-Loop Recourse:** Players can tap **"Flag for Facilitator"** on any grade they think is unfair; Admins see a flagged queue and can override scores with an audit log entry.
4. **Prompt-Injection Defense:** Student text is enclosed in `<student_answer>...</student_answer>` with explicit system instructions ignoring override attempts; detected injection attempts are flagged (`injectionSuspected: true`).
5. **Linguistic & Accessibility Fairness:** Grader prompt explicitly instructs Gemini **not** to penalize Singaporean English / Singlish phrasing, minor spelling typos, or concise bullet points — grade strictly on conceptual accuracy and booth specificity.
6. **Graceful Reliability:** If Gemini times out (`> 10s`) or errors, the submission is saved safely as `gradingStatus = 'pending_review'` (with friendly message and retry/facilitator review) so a network hiccup never wastes a student's effort.

---

## 7. Disconnect Resilience & Admin Rescue Edge Cases

| Layer | Scenario | How Discovery Quest Handles It |
| :--- | :--- | :--- |
| **1. Automatic Seamless Resume** | Player switches to Camera/WhatsApp, loses 4G in lift, or refreshes tab | `HttpOnly` cookie + `localStorage` (`X-Player-Token`) auto-restores session; `localStorage` autosaves unsent `open_text` drafts per assignment. |
| **2. Volunteer / Self-Service Recovery** | Player closed an in-app QR webview and opened Safari/Chrome | Outside volunteers show QR + 6-char code; player taps **"Recover Session"** and enters `Join Code` + `4-Digit ID` + `Nickname` to re-bind seamlessly. |
| **3. Admin 1-Click Reconnect QR** | Player forgot their 4-digit ID or struggles typing recovery details | Admin searches player by nickname in `/admin` and displays a **1-click Reconnect QR / Link** (`/?recover=<token>`) for the student to scan. |
| **4. Admin Fresh Rescue Run** | Device died / old session truly cannot be resumed mid-quest | Admin clicks **Provision Rescue Run** in `/admin`: enters nickname, **pre-seeded solved count & points** (e.g., `3` questions / `240` pts), optional **excluded booths** already visited, and **custom remaining timer** (e.g., `14` mins instead of `30`/`45` mins). Optionally marks old record `superseded` and logs audit reason. |

---

## 8. Waiting-Room Live Party Minigames (TV + Phones)

While early finishers wait back in the starting room before prize awarding, the room TV and participants' phones turn into a lightweight **Jackbox-style social game arena**.

### Core Design Principles
* **Facilitator-Controlled, Zero Hard Lockouts:** The Admin Dashboard displays how many players are back/waiting, plus each game's **soft recommended player range** (e.g., *"Recommended: 4–40 players"*). The facilitator can launch **any** game regardless of current headcount unless literally impossible (`0` players joined).
* **No Slop, Real Interaction:** Games are designed for genuine social laughs and audience participation on the shared TV screen rather than generic solo trivia spam.
* **Stack Compatibility:** Games use turn/phase-based state machines (`prompting` → `submitting` → `judging` → `reveal` → `voting` → `results`) powered cleanly by Vercel Serverless + Turso polling (`2s`).
* **Points Policy:** Default **0 quest points** (pure fun while waiting); optionally configurable small bonus points if the committee decides later.

### Confirmed Game #1: *Death by AI* (Waiting-Room TV + Phone Edition)
1. **Prompt on TV + Phones:** Gemini or a curated SIT Open House deck presents a hilarious crisis (e.g., *"The NYP canteen robot mistakes your laptop for a tray of chicken rice and heads for the compactor!"*).
2. **Phone Submission (`45s–60s`):** Waiting players submit short survival plans (`<= 160` chars) on `/play/party`.
3. **Batch AI Judgment:** Facilitator triggers (or timer auto-triggers) a single batch Gemini evaluation of all submissions, returning witty survival/demise verdicts + dramatic story lines.
4. **TV Spotlight Reveal + Optional Crowd Vote:** The TV showcases the funniest outcomes one by one or in a highlight reel, and players can vote on their phones for *"Best Survival"* / *"Funniest Failure"*.

*(Additional waiting-room party games — e.g., collaborative prompt bluffing, SIT startup pitch roast, or crowd-voted caption battles — will be brainstormed separately and plugged into `src/modules/party-games/`.)*

---

## 9. Non-Functional Requirements (NFRs)

* **Concurrency & Scale:** Comfortably support **70–300 simultaneous participants** on Vercel Serverless + Turso (`3s` jittered polling during quest, `2s` during active waiting-room party rounds).
* **Mobile UX:** `360px–430px` primary viewport, `>= 44px` tap targets, high indoor-lighting contrast, zero horizontal overflow, touch-friendly fallbacks on drag interactions.
* **Security & Privacy:** No email/phone/Singpass collection; strict server-side secret/rubric isolation; dual-role staff auth (`admin` vs. `booth`); HMAC-signed staff cookies.
* **Observability & Backups:** Full audit logs, AI grading/hint logs, UTF-8 BOM CSV exports, and one-click JSON DB backup snapshot.

---

## 10. Out of Scope

* Native iOS / Android App Store binaries.
* Email, SMS OTP, or Singpass/OAuth visitor logins.
* Indoor GPS / Bluetooth beacon positioning.
* Sub-second real-time twitch/arcade multiplayer games requiring persistent WebSocket game loops.
* Physical lucky draw prize inventory tracking.
