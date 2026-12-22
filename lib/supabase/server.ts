import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

/**
 * Supabase client untuk Server Components, Server Actions, dan Route Handlers.
 * Menggunakan session cookie milik pengguna sehingga RLS tetap berlaku.
 * Mengembalikan null bila environment Supabase belum dikonfigurasi.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  // cookies() dibaca lebih dulu agar setiap route yang membutuhkan session
  // selalu dirender dinamis, bahkan ketika environment belum diisi saat build.
  const cookieStore = await cookies();

  const config = getSupabasePublicConfig();
  if (!config) return null;

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component tidak dapat menulis cookie.
          // Refresh session sudah ditangani oleh proxy.ts.
        }
      },
    },
  });
}
