import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { UserRole } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types";

/**
 * Memverifikasi user melalui Supabase Auth (getUser, bukan getSession) lalu
 * membaca profil dan role dari tabel profiles.
 */
export async function getAuthenticatedUser(
  supabase: SupabaseClient,
): Promise<SessionUser | null> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;

  const role: UserRole = profile.role === "admin" ? "admin" : "customer";

  return {
    id: profile.id as string,
    email: (profile.email as string) || user.email || "",
    full_name: (profile.full_name as string) || "Pengguna",
    role,
    created_at: profile.created_at as string,
  };
}

/** Untuk Server Components yang hanya ingin tahu apakah user sudah login. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  try {
    return await getAuthenticatedUser(supabase);
  } catch {
    return null;
  }
}

/** Wajib login. Mengembalikan user + client yang terikat session (RLS aktif). */
export async function requireUser(nextPath = "/dashboard") {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=konfigurasi");

  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);

  return { user, supabase };
}

/** Hanya customer. Admin diarahkan ke dashboard admin. */
export async function requireCustomer(nextPath = "/dashboard") {
  const { user, supabase } = await requireUser(nextPath);
  if (user.role !== "customer") redirect("/admin");
  return { user, supabase };
}

/** Hanya admin. Customer diarahkan ke dashboard customer. */
export async function requireAdmin(nextPath = "/admin") {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=konfigurasi");

  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (user.role !== "admin") redirect("/dashboard");

  return { user, supabase };
}
