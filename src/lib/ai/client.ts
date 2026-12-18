import { GoogleGenAI } from "@google/genai";
import { env } from "@/env";

const globalForGenAI = globalThis as typeof globalThis & {
  __dqGenAiClient?: GoogleGenAI;
  __dqGenAiApiKey?: string;
};

export function hasGeminiApiKey(): boolean {
  return env.GEMINI_API_KEY.trim().length > 0;
}

export function getGeminiModel(): string {
  const configured = env.GEMINI_MODEL.trim();
  return configured.length > 0 ? configured : "gemini-4-hydrogen";
}

export function getGenAIClient(): GoogleGenAI | null {
  const apiKey = env.GEMINI_API_KEY.trim();
  if (!apiKey) {
    return null;
  }

  if (globalForGenAI.__dqGenAiClient && globalForGenAI.__dqGenAiApiKey === apiKey) {
    return globalForGenAI.__dqGenAiClient;
  }

  const client = new GoogleGenAI({ apiKey });
  globalForGenAI.__dqGenAiClient = client;
  globalForGenAI.__dqGenAiApiKey = apiKey;
  return client;
}
