import { z } from "zod";

const publicSupabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url("NEXT_PUBLIC_SUPABASE_URL harus berupa URL yang valid."),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(20, "NEXT_PUBLIC_SUPABASE_ANON_KEY tidak valid."),
});

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

/**
 * Membaca konfigurasi publik Supabase dengan validasi.
 * Mengembalikan null bila env belum diisi, sehingga aplikasi bisa menampilkan
 * pesan konfigurasi yang jelas alih-alih crash saat build.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const parsed = publicSupabaseSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  });

  if (!parsed.success) return null;

  return {
    url: parsed.data.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, ""),
    anonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}
