"use client";

import { ArrowRight, Eye, EyeOff, Lock, Mail, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { inputClass, labelClass, fieldErrorClass } from "@/lib/styles";
import { cn, readApiError } from "@/lib/utils";

interface LoginResponse {
  message?: string;
  redirectTo?: string;
  requiresConfirmation?: boolean;
}

export function LoginForm({
  configured,
  nextPath,
  initialError,
}: {
  configured: boolean;
  nextPath?: string;
  initialError?: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) errors.email = "Email wajib diisi.";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Format email tidak valid.";
    if (!password) errors.password = "Password wajib diisi.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, next: nextPath }),
      });

      if (!response.ok) {
        const message = await readApiError(response, "Login gagal. Silakan coba lagi.");
        setFormError(message);
        return;
      }

      const data = (await response.json()) as LoginResponse;
      toast({ title: "Berhasil masuk", description: "Mengarahkan Anda ke dashboard…", variant: "success" });
      router.replace(data.redirectTo || nextPath || "/dashboard");
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Selamat datang kembali</p>
      <h1 className="mt-2 text-[30px] font-extrabold tracking-tight text-ink sm:text-[34px]">Masuk ke akun Anda</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Gunakan email dan password yang terdaftar untuk melanjutkan ke dashboard.
      </p>

      {!configured ? (
        <Alert variant="warning" title="Supabase belum dikonfigurasi" className="mt-6">
          Isi <code className="rounded bg-black/5 px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 text-xs">.env.local</code>, lalu jalankan ulang server.
        </Alert>
      ) : null}

      {formError ? (
        <Alert variant="error" className="mt-6">
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className={labelClass}>
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
              }}
              disabled={!configured || submitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
              className={cn(inputClass, "pl-10")}
            />
          </div>
          {fieldErrors.email ? (
            <p id="email-error" className={fieldErrorClass}>
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
              }}
              disabled={!configured || submitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "password-error" : undefined}
              className={cn(inputClass, "pl-10 pr-11")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="password-error" className={fieldErrorClass}>
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button type="submit" variant="primary" size="lg" loading={submitting} disabled={!configured} className="mt-2 w-full">
          {submitting ? "Memeriksa akun…" : "Masuk"}
          {!submitting ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
        </Button>
      </form>

      <div className="mt-6 rounded-2xl border border-line bg-white p-4 text-sm text-neutral-600">
        <p className="flex items-start gap-2.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            Belum punya akun?{" "}
            <Link
              href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
              className="font-bold text-brand-red underline-offset-4 hover:underline"
            >
              Daftar sebagai customer
            </Link>
            . Akun admin demo disediakan melalui <code className="rounded bg-neutral-100 px-1 py-0.5 text-xs">supabase/seed.sql</code>.
          </span>
        </p>
      </div>
    </div>
  );
}
