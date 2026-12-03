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
  DATABASE_PATH: z.string().min(1).default("./data/quest.db"),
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
    DATABASE_PATH: process.env.DATABASE_PATH || undefined,
  });

  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
  }

  return parsed.data;
}

export const env: ServerEnv = loadEnv();
