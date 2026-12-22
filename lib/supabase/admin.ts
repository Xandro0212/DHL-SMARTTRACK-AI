import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServiceRoleKey } from "@/lib/env";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

/**
 * Supabase client dengan Service Role Key.
 * MELEWATI RLS — hanya boleh dipakai di server setelah otorisasi eksplisit.
 * Penggunaan: tracking publik (data sudah disanitasi), penyimpanan jawaban AI,
 * dan operasi sistem lain yang tidak dapat dijangkau anon key.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const config = getSupabasePublicConfig();
  const serviceRoleKey = getServiceRoleKey();
  if (!config || !serviceRoleKey) return null;

  return createClient(config.url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
