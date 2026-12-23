/**
 * Marks the same answers several times and prints the spread. Uses the configured AI, so it costs calls.
 * Run: npx tsx --env-file=.env scripts/measure-grading-consistency.ts [runs]
 */
import { createClient } from "@libsql/client";

const RUNS = Number(process.argv[2] ?? 6);
const PARALLEL = 3;

const ANSWERS: Array<[questionId: string, name: string, answer: string]> = [
  ["q_c54_a", "weak", "I saw cipher text and building my own website"],
  ["q_c54_a", "vague", "They teach you how to stop hackers and keep computers safe from viruses"],
  ["q_c43_a", "half", "I was able to play motion detection ai and play soccer with it"],
  ["q_c35_c", "clear", "They showed a phone payment demo that checks for fraud so your money is safer"],
  [
    "q_c85_c",
    "strong",
    "The team runs automated tests in a CI/CD pipeline before every release, so bugs are caught before users see them and updates cause less downtime",
  ],
];

async function main() {
  const source = createClient({ url: process.env.TURSO_DATABASE_URL ?? "file:./data/quest.db" });
  // Keep test marking out of the real AI log.
  process.env.TURSO_DATABASE_URL = "file::memory:";
  const { gradeOpenTextWithExplainability } = await import("@/lib/ai/grading-service");

  for (const [questionId, name, studentAnswer] of ANSWERS) {
    const { rows } = await source.execute({
      sql: "select q.*, b.course_code, b.title from questions q join booths b on b.id = q.booth_id where q.id = ?",
      args: [questionId],
    });
    const row = rows[0];
    if (!row) continue;
    const secret = JSON.parse(String(row.secret_config_json));

    const scores: number[] = [];
    let failed = 0;
    for (let done = 0; done < RUNS; done += PARALLEL) {
      const batch = await Promise.all(
        Array.from({ length: Math.min(PARALLEL, RUNS - done) }, () =>
          gradeOpenTextWithExplainability({
            sessionId: "measure",
            playerId: "measure",
            questionId,
            courseCode: String(row.course_code),
            boothTitle: String(row.title),
            questionPrompt: String(row.prompt_title),
            narrativeText: String(row.narrative_text),
            studentAnswer,
            ...secret,
          })
        )
      );
      for (const result of batch) {
        if (result.isPendingReview) failed += 1;
        else scores.push(Math.round(result.qualityScore * 100));
      }
    }
    scores.sort((a, b) => a - b);
    const spread = scores.length ? scores[scores.length - 1] - scores[0] : 0;
    console.log(
      `${questionId} ${name.padEnd(6)} spread ${String(spread).padStart(2)}  marks ${scores.join(", ")}${failed ? `  (${failed} not marked)` : ""}`
    );
  }
}

void main();
