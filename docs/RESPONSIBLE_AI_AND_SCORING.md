# Responsible AI and scoring rationale

Discovery Quest separates AI grading from score arithmetic. Gemini evaluates open-ended answers against a structured booth rubric and picks one of four shared levels per criterion, which code turns into a quality ratio between `0.00` and `1.00`. Backend TypeScript in `src/lib/game/scoring-engine.ts` and `src/lib/game/tier-engine.ts` computes every point total, bonus, and prize tier from deterministic formulas.

Run the verification script to confirm every number in this document against production code.

```bash
npx tsx scripts/verify-scoring-examples.ts
```

## Scoring formulas

Each question awards points from its maximum points `M_i`, its clamped quality score `q_i`, and its hint multiplier `H(h_i)`.

```text
Q_i = round(M_i * q_i * H(h_i))
```

For `open_text` questions, every question uses the same rubric: two criteria worth 50% each (what you saw, and why it matters), marked on one scale. The AI picks a level and never a number. `RUBRIC_LEVELS` in `src/types/question.ts` sets the marks.

| Level | Ratio | Meaning |
| --- | --- | --- |
| Missing | `0.00` | Says nothing about it, or is wrong or unrelated. |
| Vague | `0.45` | General words anyone could write, or a term on its own. |
| Clear | `0.80` | One concrete, relevant point and what it is, does or achieves. |
| Detailed | `1.00` | Clear, plus how it works, an example, or a cause and its effect. |

The same answer to the same question reuses its first marking, so resending it cannot change the mark. Run `npx tsx --env-file=.env scripts/measure-grading-consistency.ts` to measure how much marks vary with the configured model.

Code then derives the depth band from the weighted score.

| Depth band | Quality range (`q_i`) | Meaning |
| --- | --- | --- |
| `off_topic` | `0.00` | Unrelated, empty, or prompt-injection attempt. Does not pass `passQualityThreshold` (`0.40`). |
| `generic` | above `0.00`, below `0.60` | General IT definition without concrete booth evidence. |
| `specific` | `0.60` to below `0.90` | Names a concrete booth demo, tool, or programme detail. |
| `in_depth` | `0.90` to `1.00` | Connects concrete booth evidence to real-world impact or reasoning. |

Total player points combine five additive terms.

```text
S_total = sum(Q_i) + completionBonus + timeBonus + seededPoints + waitingRoomBonusPoints
```

- Completion bonus awards `completionBonusPoints` (`100`) when `solvedBeforeCutoffCount / totalAssignedBooths >= completionMinSolvedRatio` (`1.0`). Solving `6` of `6` booths earns `100` points. Solving `5` of `6` booths earns `0` points.
- Time bonus uses the remaining fraction of the player's own allocated duration, scaled by solved ratio.

```text
timeBonus = round(maxTimeBonusPoints * (solvedBeforeCutoffCount / totalAssignedBooths) * (1 - elapsedMs / allocatedMs))
```

- Staggered-start fairness holds because `allocatedMs` is the player's personal window. A player with `45` minutes allocated who finishes `6` of `6` booths in `30` minutes earns `33` points. A late starter capped to `30` minutes who finishes `6` of `6` booths in `20` minutes also earns `33` points.
- Speed-farming guard limits partial runs. Solving `1` of `6` booths in `0` milliseconds earns `17` time bonus points and `0` completion bonus points.
- Admin rescue carries prior progress into a fresh run via `seededPoints` and `seededSolvedCount` while excluding already-visited booths.
- Waiting-room party games log under `channel = "party_game"`, never insert into `ai_hint_usages`, and default `waitingRoomBonusPoints` to `0`.

## Locked scoring configuration

`DEFAULT_SCORING_CONFIG` in `src/types/question.ts` locks all eight scoring parameters.

| Config key | Locked value | Role |
| --- | --- | --- |
| `hintMultiplierByCount` | `[1.0, 0.85]` | Applies `1.0x` with `0` hints and `0.85x` once a player unlocks AI hints on a question. |
| `hintMultiplierFloor` | `0.7` | Lower bound on any custom session hint multiplier. |
| `attemptMultiplierByTry` | `[1.0, 0.75, 0.5, 0.25]` | Share of points kept when solving on try 1, 2, 3, 4+. Applies to every type except `open_text`, which has 5 tries and keeps the best score. |
| `completionBonusPoints` | `100` | Bonus awarded for completing the required booth ratio before cutoff. |
| `completionMinSolvedRatio` | `1.0` | Requires `100%` of assigned booths solved before cutoff for the completion bonus. |
| `maxTimeBonusPoints` | `100` | Maximum time bonus when all booths are solved with `100%` of allocated time left. |
| `passQualityThreshold` | `0.4` | Minimum `q_i` required for a graded `open_text` answer to count as solved. |
| `pointsPerRescueSolvedDefault` | `85` | Default points per prior solved booth when an admin provisions a rescue run. |

## Worked examples

### Single-question points (`M_i = 100`)

| Case | Quality (`q_i`) | Hints (`h_i`) | Multiplier (`H`) | Points (`Q_i`) |
| --- | --- | --- | --- | --- |
| Off-topic (`< 0.40` pass threshold) | `0.00` | `0` | `1.00` | `0` |
| Generic without hint | `0.45` | `0` | `1.00` | `45` |
| Specific without hint | `0.80` | `0` | `1.00` | `80` |
| In-depth without hint | `0.95` | `0` | `1.00` | `95` |
| Exact deterministic without hint | `1.00` | `0` | `1.00` | `100` |
| Generic with 1 hint | `0.45` | `1` | `0.85` | `38` |
| In-depth with 1 hint | `0.90` | `1` | `0.85` | `77` |
| Exact deterministic with 1 hint | `1.00` | `1` | `0.85` | `85` |

For deterministic questions the result is also multiplied by `attemptMultiplierByTry`: solving on the 2nd try without hints earns `75`.

### Seeded player `#1042` (Alex Tan) full run

Alex Tan solves `6` of `6` active assignments before cutoff with question scores `94`, `77`, `100`, `85`, `100`, and `100` (`556` question points). Alex uses AI hints on `2` questions (`q_c54_a` and `q_c85_a`) and finishes in `28` minutes out of `45` allocated minutes.

- Question points total `556`.
- Completion bonus is `100` (`6` of `6` solved).
- Time bonus is `38` (`round(100 * 1.0 * (17 / 45))`).
- Total score is `694` points, which qualifies for `Tier 1 (Gold Explorer)`.

### Admin rescue run

An admin rescues a disconnected player who already completed `3` booths (`seededSolvedCount = 3`, `seededPoints = 255`, `3` booths excluded). The player receives `14` minutes for the remaining `3` active booths, scores `90` points on each (`270` question points), uses `0` AI hints, and finishes in `10` minutes.

- Total assigned booths is `6`, and `solvedBeforeCutoffCount` is `6`.
- Question points total `270`, and `seededPoints` is `255`.
- Completion bonus is `100`, and time bonus is `29` (`round(100 * 1.0 * (4 / 14))`).
- Total score is `654` points, which qualifies for `Tier 1 (Gold Explorer)`.

## Points to prize tiers

`evaluatePlayerTier` in `src/lib/game/tier-engine.ts` evaluates active tiers from `SEED_TIERS` in `src/db/seed.ts` in descending `priority` order. The first matching tier wins.

| Tier ID | Tier name | Priority | Min points | Min solved | Max AI hints |
| --- | --- | --- | --- | --- | --- |
| `tier_1_gold` | Tier 1 (Gold Explorer) | `100` | `500` | `5` | `3` |
| `tier_2_silver_full` | Tier 2 (Silver - High Achiever) | `90` | `400` | `4` | `99` |
| `tier_2_silver_standard` | Tier 2 (Silver) | `80` | `300` | `3` | `3` |
| `tier_3_bronze` | Tier 3 (Bronze Starter) | `70` | `150` | `2` | `99` |

Boundary checks confirm the tier rules prevent gaming without locking out learners.

- A generic-only full run with `403` points, `6` solved booths, and `0` AI hints earns `tier_2_silver_full` instead of Gold.
- A high-scoring run with `550` points, `6` solved booths, and `4` AI-assisted questions exceeds the Gold AI cap (`3`) and lands in `tier_2_silver_full`.
- A run with `320` points, `3` solved booths, and `2` AI hints earns `tier_2_silver_standard`.
- A run with `180` points, `2` solved booths, and `5` AI hints earns `tier_3_bronze`.
- A run with `100` points, `1` solved booth, and `0` AI hints matches no tier (`null`).

## Responsible AI pillars

| Pillar | Implementation mechanism | Repo files |
| --- | --- | --- |
| Transparency and explainability | Returns criterion-level `evidenceQuote`, `reason`, `depthBand`, and deterministic point math to the player UI. | `src/lib/ai/grading-service.ts`, `src/lib/game/scoring-engine.ts`, `src/components/player/ExplainableScoreCard.tsx` |
| Auditability | Stores `gradingAuditJson` (model, prompt version, latency, rubric snapshot, raw output) and writes `audit_logs` on admin actions with JSON export. | `src/db/schema.ts`, `src/lib/ai/grading-service.ts`, `src/app/api/admin/logs/route.ts`, `src/app/api/admin/backup/route.ts` |
| Human-in-the-loop recourse | Lets players flag any graded answer for facilitator review and lets admins override points with a required note. | `src/components/player/ExplainableScoreCard.tsx`, `src/app/api/questions/[assignmentId]/flag/route.ts`, `src/components/admin/GradingReviewQueue.tsx`, `src/app/api/admin/grading/route.ts`, `src/app/api/admin/grading/[submissionId]/override/route.ts` |
| Prompt-injection defense and secret isolation | Escapes student text on the server, wraps it as `{"student_input":"<input>…</input>"}` inside `<student_answer>` / `<student_question>` tags, classifies attempts (`none` / `mixed` / `injection_only`), scores only quotes found in the genuine answer, strips `secretConfigJson` from client DTOs, and scrubs exact answers (`>= 3` chars) from AI hints. | `src/lib/ai/grading-service.ts`, `src/lib/ai/hint-service.ts`, `src/types/question.ts`, `src/lib/game/player-state.ts` |
| Linguistic and accessibility fairness | Instructs the grader to evaluate meaning rather than grammar, Singlish phrasing, minor typos, or bullet lists. | `src/lib/ai/grading-service.ts` |
| Graceful reliability | Falls back to `pending_review` if Gemini times out or returns invalid JSON, and returns a safe hint fallback if the hint call fails. | `src/lib/ai/grading-service.ts`, `src/modules/questions/open-text/evaluator.ts`, `src/app/api/questions/[assignmentId]/hints/route.ts` |
