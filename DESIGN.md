# DESIGN.md — Discovery Quest (Well-Traveled Passport)

**Visual World:** `vernacular-ephemera-well-traveled-passport` (approved from `.impeccable/mocks/decision/r2-passport.png`)  
**Product:** Discovery Quest — NYP School of Information Technology (SIT) Open House 2027  
**Scope:** Participant mobile quest (`/`, `/play`, `/play/questions/[assignmentId]`, `/play/summary`), Waiting-Room Party Phone (`/play/party`), and Room TV / Projector (`/admin/projector`, `PartyTvShell`, `DeathByAiTvView`). Staff `/admin/*` ops pages and `/admin/cards` A4 print layout remain utilitarian and untouched.

---

## 1. Visual Language & Materiality

Discovery Quest is modeled after an **official Singapore-inspired Explorer Passport**:
- **Cover & Structural Trim:** Deep burgundy leather (`#6b1426`, `#4a0c1b`, `#2a0912`) paired with gold foil (`#d4a843`, `#f2cf78`).
- **Visa Pages:** Warm security paper (`#faf6f0`, `#fdfbf7`, `#f3ece0`) with a subtle inline-SVG guilloché wave watermark (`.passport-paper-bg`), fine paper hairlines (`#e5dac7`, `#d8cbb8`), and OCR-B machine-readable headers.
- **Diploma Stamps:** Each SIT diploma booth receives a distinct tilted colored rubber stamp (`PassportStamp`) when solved (`C43` teal oval, `C54` indigo rect, `C35` emerald rounded, `C85` amber circle, `C36` cobalt oval, `C24` crimson box) — with a one-shot stamp animation guarded by `@media (prefers-reduced-motion: no-preference)`.
- **Room TV / Projector Stage:** Deep burgundy stage (`.passport-stage-bg`) with gold filigree, gold-framed QR plaque, and high-contrast OCR-B countdowns readable from across a classroom.

---

## 2. Color Tokens (`src/app/globals.css`)

| Token | Hex | Role |
|---|---|---|
| `--passport-burgundy` | `#6b1426` | Primary cover, active borders, primary CTAs |
| `--passport-burgundy-dark` | `#4a0c1b` | Deep cover gradient, secondary headers |
| `--passport-burgundy-stage` | `#24060f` | Room TV / Projector stage background |
| `--passport-gold` | `#d4a843` | Gold foil borders, corner notches, accents |
| `--passport-gold-bright` | `#f2cf78` | High-contrast gold text on dark burgundy |
| `--passport-paper` | `#faf6f0` | Page background with guilloché watermark |
| `--passport-card` | `#fdfbf7` | Visa page cards, forms, ledgers |
| `--passport-strip` | `#f3ece0` | OCR-B data strips, muted wells |
| `--passport-border` | `#e5dac7` | Card hairlines & dividers |
| `--passport-ink` | `#1c1514` | Primary body ink (high contrast on cream) |
| `--passport-ink-muted` | `#6f615b` | Secondary metadata & helper copy |

---

## 3. Typography (`src/app/layout.tsx`)

- **Display (`--font-passport-display`):** `Cinzel` — passport cover crest, section titles, projector headlines.
- **Body (`--font-passport-sans`):** `Manrope` — high-legibility mobile body copy, form labels, quiz prompts.
- **Machine-Readable / Telemetry (`--font-passport-mono`):** `JetBrains Mono` with `tabular-nums` — live countdown timer, `#playerCode`, join codes, score ledger, visa page numbers.

---

## 4. Accessibility & Mobile Ergonomics

- **Bright Indoor Campus Lighting:** High-contrast dark ink (`#1c1514`) on warm cream (`#fdfbf7`) and bright gold/white on deep burgundy (`#6b1426` / `#2a0912`).
- **Touch Targets:** Every interactive button, option card, up/down reorder control, and link enforces `min-h-11` (`44px`) or `min-h-12` (`48px`).
- **Zero Horizontal Overflow:** All player screens are constrained to `max-w-md` and verified at `360px–390px` viewports.
- **Reduced Motion:** `.passport-stamp-animated` only runs inside `@media (prefers-reduced-motion: no-preference)`.
- **Browser UI Theming:** `.passport-scope` sets `accent-color`, `scrollbar-color`, `::selection`, `:focus-visible`, and `themeColor = "#6b1426"`.
