import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function resolveLibsqlUrl(rawUrl: string): string {
  if (!rawUrl.startsWith("file:")) {
    return rawUrl;
  }

  const filePart = rawUrl.slice("file:".length);
  if (filePart === ":memory:" || filePart.startsWith("///")) {
    return rawUrl;
  }

  const resolvedPath = path.isAbsolute(filePart)
    ? filePart
    : path.resolve(process.cwd(), filePart);

  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Keep relative file:./... clean on Windows/POSIX, or convert absolute paths via pathToFileURL
  if (!path.isAbsolute(filePart)) {
    return rawUrl;
  }
  return pathToFileURL(resolvedPath).href;
}

const rawDbUrl = process.env.TURSO_DATABASE_URL || "file:./data/quest.db";
const dbUrl = resolveLibsqlUrl(rawDbUrl);
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

const globalForDb = globalThis as unknown as {
  tursoClient?: Client;
};

export const tursoClient: Client =
  globalForDb.tursoClient ??
  createClient({
    url: dbUrl,
    ...(authToken ? { authToken } : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.tursoClient = tursoClient;
}

export const db = drizzle(tursoClient, { schema });
