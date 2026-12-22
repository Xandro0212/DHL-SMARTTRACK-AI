import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { fieldErrors, firstIssueMessage, profileUpdateSchema } from "@/lib/validations";

export async function PATCH(request: Request) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data profil tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  try {
    if (parsed.data.action === "update_name") {
      const { data, error } = await auth.supabase
        .from("profiles")
        .update({ full_name: parsed.data.full_name })
        .eq("id", auth.user.id)
        .select("id, full_name, email, role, created_at")
        .single();

      if (error || !data) {
        console.error("Profile name update error:", error?.message);
        return apiError("Nama profil gagal diperbarui. Silakan coba lagi.", 500);
      }

      return apiSuccess({
        message: "Nama profil berhasil diperbarui.",
        profile: data,
      });
    }

    // Ganti password: verifikasi password saat ini terlebih dahulu.
    const { error: verifyError } = await auth.supabase.auth.signInWithPassword({
      email: auth.user.email,
      password: parsed.data.current_password,
    });

    if (verifyError) {
      return apiError("Password saat ini salah.", 400, {
        fieldErrors: { current_password: ["Password saat ini salah."] },
      });
    }

    if (parsed.data.current_password === parsed.data.new_password) {
      return apiError("Password baru harus berbeda dari password saat ini.", 422, {
        fieldErrors: { new_password: ["Password baru harus berbeda dari password saat ini."] },
      });
    }

    const { error: updateError } = await auth.supabase.auth.updateUser({
      password: parsed.data.new_password,
    });

    if (updateError) {
      if (/should be different|same/i.test(updateError.message)) {
        return apiError("Password baru harus berbeda dari password saat ini.", 422, {
          fieldErrors: { new_password: ["Password baru harus berbeda dari password saat ini."] },
        });
      }
      if (/weak|password/i.test(updateError.message)) {
        return apiError("Password baru terlalu lemah. Gunakan kombinasi huruf dan angka yang lebih kuat.", 422);
      }
      console.error("Password update error:", updateError.message);
      return apiError("Password gagal diperbarui. Silakan coba lagi.", 500);
    }

    return apiSuccess({ message: "Password berhasil diperbarui." });
  } catch (error) {
    console.error("PATCH /api/profile exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
