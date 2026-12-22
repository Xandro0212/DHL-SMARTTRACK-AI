import { apiError, apiSuccess, readJsonBody } from "@/lib/api";
import { safeNextPath } from "@/lib/utils";
import { fieldErrors, firstIssueMessage, loginSchema } from "@/lib/validations";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError(
      "Supabase belum dikonfigurasi di server. Lengkapi environment variables terlebih dahulu.",
      503,
      { code: "CONFIG_MISSING" },
    );
  }

  const body = await readJsonBody(request);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data login tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const { email, password } = parsed.data;
  const requestedNext =
    body && typeof body === "object" && "next" in body && typeof body.next === "string"
      ? body.next
      : undefined;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      return apiError("Email atau password salah. Periksa kembali kredensial Anda.", 401);
    }

    let { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    // Fallback bila profil belum dibuat oleh trigger (misalnya trigger belum terpasang).
    if (!profile) {
      const fallbackName =
        (typeof data.user.user_metadata?.full_name === "string" &&
          data.user.user_metadata.full_name.trim()) ||
        email.split("@")[0];
      const { data: createdProfile } = await supabase
        .from("profiles")
        .insert({
          id: data.user.id,
          full_name: fallbackName.slice(0, 100),
          email: data.user.email ?? email,
          role: "customer",
        })
        .select("role")
        .maybeSingle();
      profile = createdProfile;
    }

    if (!profile) {
      await supabase.auth.signOut();
      return apiError(
        "Profil pengguna tidak ditemukan. Pastikan migration database sudah dijalankan.",
        500,
      );
    }

    const role = profile.role === "admin" ? "admin" : "customer";
    const defaultRedirect = role === "admin" ? "/admin" : "/dashboard";
    const next = safeNextPath(requestedNext, defaultRedirect);

    return apiSuccess({
      message: "Login berhasil.",
      role,
      redirectTo: requestedNext ? next : defaultRedirect,
    });
  } catch (error) {
    console.error("Login route error:", error);
    return apiError("Terjadi kesalahan pada server. Silakan coba lagi.", 500);
  }
}
