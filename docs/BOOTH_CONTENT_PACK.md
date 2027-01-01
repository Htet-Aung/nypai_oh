# Booth content pack — NYP SIT Open House 2027 (48 Visitor-Friendly Questions)

This document lists all **48 beginner-friendly Cluedo-lite questions and Owl clues** seeded across the **12 real NYP SIT Open House 2027 booths** in `src/db/seed.ts` (all sourced strictly from [BOOTH_FACT_SHEET_2027.md](./BOOTH_FACT_SHEET_2027.md), zero `C36`/`C24` placeholder booths, zero invented descriptions for the 7 Slide-27 CITI projects).

- **Plain, Secondary-School-Friendly Language:** All player-facing titles, Owl clues, options, hints, location lines, and map badges avoid internal NYP course codes (`C43`, `C85`, `C35`, `C54`, `C36`, `C24`) and unexplained acronyms (`SBM`, `LT-L3`, `EAE`, `JAE`, `MLOps`, `NLP`, `LMS`, `DOB`), referring instead to visible booth/topic names (*Builder's Journey — Applied AI Booth*, *AI Companion — Computing Booth*, *Block Quest — Business & FinTech Booth*, *Defender's Mission — Cybersecurity Booth*, *Future Gallery in Lecture Theatre L3*, *Level 3 CITI Hub*). Server-only `secretConfig` rubrics still recognize codes/acronyms if a visitor quotes them off a poster.
- **All 12 booths are Active simultaneously** (`isActive: true`).
- **Balanced random 6-booth dealing:** `dealBoothAssignments` in `src/lib/game/assignment-dealer.ts` deals each player **6 distinct booths** (1 random lowest-count booth per domain/animal slot so every player sees all 6 unique 3D forest animals within the **20-minute** timer), plus **1 balanced variant per booth** (across **4 variants**).
- Across **8 players**, all 12 booths and all **48** question variants are covered evenly.
- **Format distribution:** **12 `open_text`** (1/booth), **12 `mcq`** (1/booth, balanced **`a`: 3, `b`: 3, `c`: 3, `d`: 3**), **10 `short_text`**, **8 `drag_match`**, **6 `drag_order`** — every booth has **4 distinct formats**.

Every variant passes `validateQuestionConfigsByType` in `src/types/question.ts`. Run `npm run db:seed` to load/refresh these rows idempotently.

## Question pool reference (12 booths × 4 variants = 48 questions)

| Booth (Badge · Area) | Variant ID | Format | Prompt title | Slide ref | Answer shape / Rubric weights |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `booth_stories_journeys` (`Careers`, L2 Envision) | `q_wall_a` | `open_text` | A Story That Caught Your Eye | Slides 6–19 | `wall_specific_detail` (0.50), `wall_personal_link` (0.50) |
| `booth_stories_journeys` (`Careers`, L2 Envision) | `q_wall_b` | `drag_match` | Match the Numbers on the Wall | Slide 19 | 3 pairs: `40+` Companies, `30+` Overseas, `14+` Startups *(verify Jan 7 morning)* |
| `booth_stories_journeys` (`Careers`, L2 Envision) | `q_wall_c` | `drag_order` | Follow the Four Wall Chapters | Slides 7–18 | 4 chapters: Navigating Uncertainties → The Future of Jobs → Preparing for Tomorrow → Creating Your Own Future |
| `booth_stories_journeys` (`Careers`, L2 Envision) | `q_wall_d` | `mcq` | Real Company Projects | Slide 19 | 4 options; correct **`a`** (`140+ company projects`) |
| `booth_c85` (`Computing`, L2 Envision) | `q_c85_a` | `open_text` | Meet the Robot Dog & AI Teammates | Slide 20 | `c85_concrete_detail` (0.50), `c85_human_ai_link` (0.50) |
| `booth_c85` (`Computing`, L2 Envision) | `q_c85_b` | `drag_match` | Match the Three Computing Promises | Slide 20 | 3 pairs: `01 AI-Native`, `02 Future Tech`, `03 Human Edge` |
| `booth_c85` (`Computing`, L2 Envision) | `q_c85_c` | `mcq` | Who Certifies Computing Students? | Slide 20 | 4 options; correct **`c`** (`Oracle Academy & Google Cloud`) |
| `booth_c85` (`Computing`, L2 Envision) | `q_c85_d` | `short_text` | Spot the Robot Dog's Brand | Slide 20 | Accepted: `UNITREE` (+ aliases) |
| `booth_c43` (`AI`, L2 Envision) | `q_c43_a` | `open_text` | Old Computer vs. Building with AI | Slide 21 | `c43_exhibit_contrast` (0.50), `c43_real_application` (0.50) |
| `booth_c43` (`AI`, L2 Envision) | `q_c43_b` | `mcq` | Designed With Tech Giants | Slide 21 | 4 options; correct **`b`** (`Microsoft and Google Cloud`) |
| `booth_c43` (`AI`, L2 Envision) | `q_c43_c` | `drag_order` | Order the Three Builder Promises | Slide 21 | 3 highlights: Build AI Solutions with Global Tech Giants → Go Global, Expand Your Horizons → Fast-Track Your Future |
| `booth_c43` (`AI`, L2 Envision) | `q_c43_d` | `short_text` | Finish the Applied AI Motto | Slide 21 | Accepted: `DECISIONS`, `DECISION` |
| `booth_technopreneurship` (`Startups`, L2 Envision) | `q_startup_a` | `open_text` | Outsmart the Fake Caller | Slide 22 | `startup_virage_how` (0.50), `startup_action_step` (0.50) |
| `booth_technopreneurship` (`Startups`, L2 Envision) | `q_startup_b` | `short_text` | Name the Student Anti-Scam Startup | Slide 22 | Accepted: `VIRAGE` |
| `booth_technopreneurship` (`Startups`, L2 Envision) | `q_startup_c` | `drag_order` | Crack the Stay SAFE Steps | Slide 22 | 4 non-acrostic steps in `s` → `a` → `f` → `e` order |
| `booth_technopreneurship` (`Startups`, L2 Envision) | `q_startup_d` | `mcq` | The Official Anti-Scam Hotline | Slide 22 | 4 options; correct **`d`** (`1799`) |
| `booth_future_gallery` (`Go Beyond`, L2 Lecture Theatre L3) | `q_gallery_a` | `open_text` | Picture Your Future Story | Slides 4, 25–26 | `gallery_stop_cited` (0.50), `gallery_personal_vision` (0.50) |
| `booth_future_gallery` (`Go Beyond`, L2 Lecture Theatre L3) | `q_gallery_b` | `mcq` | A Polytechnic-Only Overseas First | Slide 26 | 4 options; correct **`c`** (full semester overseas exchange counting toward diploma credits) |
| `booth_future_gallery` (`Go Beyond`, L2 Lecture Theatre L3) | `q_gallery_c` | `drag_order` | Walk the Four Gallery Stops | Slide 26 | 4 stops: Students' Experiences → Global Opportunities → Digital Avatar → Personalized Stories |
| `booth_future_gallery` (`Go Beyond`, L2 Lecture Theatre L3) | `q_gallery_d` | `short_text` | Hidden Surprises in the VR Tour | Slide 26 notes | Accepted: `3`, `THREE` (+ aliases) |
| `booth_c35` (`FinTech`, L3 Envision) | `q_c35_a` | `mcq` | Business Meets App Building | Slide 23 | 4 options; correct **`b`** (`Low-Code App Development & Technopreneurship`) |
| `booth_c35` (`FinTech`, L3 Envision) | `q_c35_b` | `short_text` | Crack the Mining Equation | Slide 23 | Accepted: `NONCE`, `A NONCE`, `THE NONCE` |
| `booth_c35` (`FinTech`, L3 Envision) | `q_c35_c` | `open_text` | Unlock a Block, Build a Business | Slide 23 | `c35_concrete_detail` (0.50), `c35_real_world_value` (0.50) |
| `booth_c35` (`FinTech`, L3 Envision) | `q_c35_d` | `drag_order` | Order the Three FinTech Promises | Slide 23 | 3 highlights: Lead the Future of Business and Tech → Go On Overseas Adventures → One Diploma, Multiple Pathways |
| `booth_c54` (`Cyber`, L3 Envision) | `q_c54_a` | `open_text` | How Defenders Stop Cyber Attacks | Slides 5, 24 | `c54_defense_skill` (0.50), `c54_threat_prevented` (0.50) |
| `booth_c54` (`Cyber`, L3 Envision) | `q_c54_b` | `drag_match` | Match the Cyber Booth Highlights | Slide 24 | 3 pairs: `EC-Council`, `CSIT-Nanyang`, `Digital Defender` |
| `booth_c54` (`Cyber`, L3 Envision) | `q_c54_c` | `mcq` | Certificates & Scholarships | Slide 24 | 4 options; correct **`a`** (`EC-Council certificates & the CSIT-Nanyang Scholarship`) |
| `booth_c54` (`Cyber`, L3 Envision) | `q_c54_d` | `drag_order` | Order the Three Cyber Promises | Slide 24 | 3 highlights: Defend the Future with AI-Powered Cybersecurity → Excel as a CSIT-Nanyang Scholar → Level Up with Real-World Cybersecurity Skills and Industry Certs |
| `booth_citi_softdev` (`Apps`, L3 CITI Hub) | `q_citi_sw_a` | `open_text` | Peek at a Student App or Cloud Room | Slides 13, 17, 27 | `citi_sw_exhibit` (0.50), `citi_sw_user_value` (0.50) *(accepts live AMDigiparts/PlusOne/Showcase observations)* |
| `booth_citi_softdev` (`Apps`, L3 CITI Hub) | `q_citi_sw_b` | `mcq` | Spot This Zone's Hands-On Room | Slide 27 | 4 options; correct **`d`** (`Cloud Computing`) |
| `booth_citi_softdev` (`Apps`, L3 CITI Hub) | `q_citi_sw_c` | `drag_match` | Match the Student Projects to Their Zone | Slide 27 | 3 pairs: ArchAIve & PlusOne → SoftDev, Camoji & SoLeaf → AI, Quaint Analysis → FinTech |
| `booth_citi_softdev` (`Apps`, L3 CITI Hub) | `q_citi_sw_d` | `short_text` | The Heritage Records Project | Slides 13, 17, 27 | Accepted: `ARCHAIVE` |
| `booth_citi_cyber` (`Cyber`, L3 CITI Hub) | `q_citi_sec_a` | `mcq` | Spot the Featured Cyber Scholarship | Slide 27 | 4 options; correct **`b`** (`CSIT-Nanyang Scholarship`) |
| `booth_citi_cyber` (`Cyber`, L3 CITI Hub) | `q_citi_sec_b` | `short_text` | Name the Cyber Command Room | Slide 27 | Accepted: `SOC`, `SECURITY OPERATION(S) CENTRE/CENTER` |
| `booth_citi_cyber` (`Cyber`, L3 CITI Hub) | `q_citi_sec_c` | `open_text` | Ask a Student Cyber Presenter | Slide 27 | `citi_sec_exhibit` (0.50), `citi_sec_impact` (0.50) *(accepts live OT Security/Malware Analyser observations)* |
| `booth_citi_cyber` (`Cyber`, L3 CITI Hub) | `q_citi_sec_d` | `drag_match` | What Lives in the Cyber Zone? | Slide 27 | 3 pairs: OT Security & Malware Analyser, Security Operation Centre, Humanoid Robot |
| `booth_citi_fintech` (`FinTech`, L3 CITI Hub) | `q_citi_fin_a` | `short_text` | Spot the Two-Word FinTech Project | Slide 27 | Accepted: `QUAINT ANALYSIS`, `QUAINT` |
| `booth_citi_fintech` (`FinTech`, L3 CITI Hub) | `q_citi_fin_b` | `mcq` | What You Earn for Your Portfolio | Slide 27 notes | 4 options; correct **`a`** (`A Certificate of Attendance`) |
| `booth_citi_fintech` (`FinTech`, L3 CITI Hub) | `q_citi_fin_c` | `open_text` | Money Meets Technology | Slide 27 | `citi_fin_exhibit` (0.50), `citi_fin_value` (0.50) *(accepts live Quaint Analysis observations)* |
| `booth_citi_fintech` (`FinTech`, L3 CITI Hub) | `q_citi_fin_d` | `drag_match` | Match the Hands-On Rooms | Slide 27 | 3 pairs: Blockchain Mining → FinTech, Teachable Machine → AI, Cloud Computing → SoftDev |
| `booth_citi_ai` (`AI`, L3 CITI Hub) | `q_citi_ai_a` | `open_text` | What Goes In, What Comes Out? | Slide 27 | `citi_ai_demo` (0.50), `citi_ai_outcome` (0.50) *(accepts live Camoji/SoLeaf observations)* |
| `booth_citi_ai` (`AI`, L3 CITI Hub) | `q_citi_ai_b` | `short_text` | Name the Hands-On AI Room | Slide 27 | Accepted: `TEACHABLE MACHINE`, `TEACHABLE MACHINES` |
| `booth_citi_ai` (`AI`, L3 CITI Hub) | `q_citi_ai_c` | `mcq` | Spot the Two AI Student Projects | Slide 27 | 4 options; correct **`d`** (`Camoji & SoLeaf`) |
| `booth_citi_ai` (`AI`, L3 CITI Hub) | `q_citi_ai_d` | `drag_match` | Explore the AI Zone & Centre Hall | Slide 27 | 3 pairs: Camoji & SoLeaf, Teachable Machine, Humanoid Robot |
| `booth_citi_advisor` (`Advice`, L3 CITI Hub) | `q_citi_adv_a` | `mcq` | Count the Course Roadmap Screens | Slide 28 | 4 options; correct **`c`** (`5 TVs`) *(verify Jan 7 morning)* |
| `booth_citi_advisor` (`Advice`, L3 CITI Hub) | `q_citi_adv_b` | `short_text` | Name the Student Guides | Slide 28 | Accepted: `NYP INSIDERS`, `NYP INSIDER`, `INSIDERS`, `INSIDER` |
| `booth_citi_advisor` (`Advice`, L3 CITI Hub) | `q_citi_adv_c` | `open_text` | One Question for an Adviser or Student Guide | Slide 28 | `citi_adv_insight` (0.50), `citi_adv_next_step` (0.50) |
| `booth_citi_advisor` (`Advice`, L3 CITI Hub) | `q_citi_adv_d` | `drag_match` | Meet the Course Sharing Team | Slide 28 | 3 pairs: Friendly Staff, NYP Insiders, Course Roadmap Screens |

## Morning-setup visual checks (Jan 7, 2027)

1. Confirm mounted screen count at CITI Course Advisor (`q_citi_adv_a` = **`5 TVs`**, Slide 28).
2. Confirm printed stats on the Stories & Journeys Stats Board (`q_wall_b` = **`40+`**, **`30+`**, **`14+`** and `q_wall_d` = **`140+`**, Slide 19).

## Live editing on event day

All 12 booths and 48 questions can be edited live on `/admin/config` (either via the interactive Block L **Map View** across Level 2, Level 3 Envision, and Level 3 CITI, or the area-grouped **List View**). Edits to existing questions apply immediately to active players; toggling booths or variants applies to newly joining players.
