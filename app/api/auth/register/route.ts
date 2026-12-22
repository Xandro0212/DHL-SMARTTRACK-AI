import { fieldErrors, firstIssueMessage, registerSchema } from "@/lib/validations";
import { apiError, apiSuccess, readJsonBody } from "@/lib/api";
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
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data pendaftaran tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const { full_name, email, password } = parsed.data;
  const origin = request.headers.get("origin") ?? new URL(request.url).origin;
  const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent("/dashboard")}`;

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name },
        emailRedirectTo,
      },
    });

    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        return apiError("Email sudah terdaftar. Silakan masuk dengan akun tersebut.", 409);
      }
      if (/rate limit|too many/i.test(error.message)) {
        return apiError("Terlalu banyak percobaan pendaftaran. Coba lagi beberapa saat lagi.", 429);
      }
      console.error("Supabase signUp error:", error.message);
      return apiError("Pendaftaran gagal diproses. Silakan coba lagi.", 400);
    }

    // Supabase dapat mengembalikan user tanpa identities jika email sudah terdaftar
    // (perlindungan enumerasi akun).
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return apiError("Email sudah terdaftar. Silakan masuk dengan akun tersebut.", 409);
    }

    const requiresConfirmation = !data.session;

    return apiSuccess(
      {
        message: requiresConfirmation
          ? "Akun berhasil dibuat. Silakan cek email Anda untuk mengonfirmasi akun sebelum masuk."
          : "Akun berhasil dibuat. Selamat datang di DHL SmartTrack AI!",
        requiresConfirmation,
        redirectTo: requiresConfirmation ? null : "/dashboard",
      },
      201,
    );
  } catch (error) {
    console.error("Register route error:", error);
    return apiError("Terjadi kesalahan pada server. Silakan coba lagi.", 500);
  }
}
