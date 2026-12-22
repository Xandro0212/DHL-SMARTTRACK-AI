import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun DHL SmartTrack AI untuk melacak paket, menggunakan AI Assistant, dan memantau keluhan.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getCurrentUser();
    if (user) redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  let initialError: string | null = null;
  if (params.error === "konfigurasi") {
    initialError = "Supabase belum dikonfigurasi. Lengkapi environment variables lalu jalankan ulang server.";
  } else if (params.error === "konfirmasi") {
    initialError = "Tautan konfirmasi email tidak valid atau sudah kedaluwarsa. Silakan coba masuk atau daftar ulang.";
  } else if (params.error) {
    initialError = params.error.slice(0, 240);
  }

  return (
    <AuthShell>
      <LoginForm
        configured={configured}
        nextPath={params.next ? safeNextPath(params.next, "") : undefined}
        initialError={initialError}
      />
    </AuthShell>
  );
}
