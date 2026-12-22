import "server-only";
import { z } from "zod";
import { DEFAULT_GEMINI_FALLBACK_MODEL, DEFAULT_GEMINI_MODEL } from "@/lib/constants";

const serviceRoleSchema = z.string().min(20, "SUPABASE_SERVICE_ROLE_KEY tidak valid.");
const geminiKeySchema = z.string().min(10, "GEMINI_API_KEY tidak valid.");

/** Service Role Key hanya boleh dibaca di server. */
export function getServiceRoleKey(): string | null {
  const parsed = serviceRoleSchema.safeParse(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  return parsed.success ? parsed.data : null;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
  fallbackModel: string;
}

/** Konfigurasi Gemini hanya untuk kode server (API route). */
export function getGeminiConfig(): GeminiConfig | null {
  const key = geminiKeySchema.safeParse(process.env.GEMINI_API_KEY?.trim());
  if (!key.success) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_GEMINI_FALLBACK_MODEL;
  return { apiKey: key.data, model, fallbackModel };
}

export function isGeminiConfigured(): boolean {
  return getGeminiConfig() !== null;
}
