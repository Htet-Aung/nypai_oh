import { z } from "zod";

const serverEnvSchema = z.object({
  SESSION_SECRET: z
    .string()
    .min(16)
    .default("dev-only-insecure-session-secret-change-me-32chars"),
  ADMIN_PASSWORD: z.string().min(1).default("nyp-sit-admin-dev"),
  BOOTH_PIN: z.string().min(1).default("2027"),
  GEMINI_API_KEY: z.string().default(""),
  GEMINI_MODEL: z.string().min(1).default("gemini-4-hydrogen"),
  NEXT_PUBLIC_APP_URL: z.string().default(""),
  TURSO_DATABASE_URL: z.string().min(1).default("file:./data/quest.db"),
  TURSO_AUTH_TOKEN: z.string().default(""),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function loadEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    SESSION_SECRET: process.env.SESSION_SECRET || undefined,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || undefined,
    BOOTH_PIN: process.env.BOOTH_PIN || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: process.env.GEMINI_MODEL || undefined,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL || undefined,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN || undefined,
  });

  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
  }

  return parsed.data;
}

export const env: ServerEnv = loadEnv();
