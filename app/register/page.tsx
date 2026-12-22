import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun customer DHL SmartTrack AI untuk melacak paket dan mengelola keluhan.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getCurrentUser();
    if (user) redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <AuthShell>
      <RegisterForm
        configured={configured}
        nextPath={params.next ? safeNextPath(params.next, "") : undefined}
      />
    </AuthShell>
  );
}
