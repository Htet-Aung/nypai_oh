import { sqlite } from "@/db";
import { jsonError, jsonOk } from "@/lib/utils/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const row = sqlite.prepare("SELECT 1 AS ok").get() as { ok: number } | undefined;
    if (!row || row.ok !== 1) {
      return jsonError("DB_UNHEALTHY", "Database health check failed", 500);
    }

    return jsonOk({
      status: "ok",
      serverNow: Date.now(),
    });
  } catch (error) {
    console.error("Health check error:", error);
    return jsonError("DB_ERROR", "Unable to reach SQLite database", 500);
  }
}
