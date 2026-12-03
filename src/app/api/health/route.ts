import { tursoClient } from "@/db";
import { jsonError, jsonOk } from "@/lib/utils/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await tursoClient.execute("SELECT 1 AS ok");
    const okVal = Number(res.rows[0]?.ok);
    if (okVal !== 1) {
      return jsonError("DB_UNHEALTHY", "Database health check failed", 500);
    }

    return jsonOk({
      status: "ok",
      serverNow: Date.now(),
    });
  } catch (error) {
    console.error("Health check error:", error);
    return jsonError("DB_ERROR", "Unable to reach Turso/libSQL database", 500);
  }
}
