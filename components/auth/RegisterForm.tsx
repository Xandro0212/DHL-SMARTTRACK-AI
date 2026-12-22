"use client";

import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, MailCheck, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { fieldErrorClass, inputClass, labelClass } from "@/lib/styles";

interface RegisterFieldErrors {
  full_name?: string;
  email?: string;
  password?: string;
  confirm_password?: string;
  terms?: string;
}

interface RegisterResponse {
  message?: string;
  error?: string;
  requiresConfirmation?: boolean;
  redirectTo?: string | null;
}

function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (password.length >= 12 || /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export function RegisterForm({
  configured,
  nextPath,
}: {
  configured: boolean;
  nextPath?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  const score = useMemo(() => passwordScore(password), [password]);
  const passwordRules = [
    { label: "Minimal 8 karakter", ok: password.length >= 8 },
    { label: "Mengandung huruf dan angka", ok: /[A-Za-z]/.test(password) && /[0-9]/.test(password) },
  ];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const errors: RegisterFieldErrors = {};
    if (fullName.trim().length < 2) errors.full_name = "Nama lengkap minimal 2 karakter.";
    else if (fullName.trim().length > 100) errors.full_name = "Nama lengkap maksimal 100 karakter.";
    if (!email.trim()) errors.email = "Email wajib diisi.";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Format email tidak valid.";
    if (password.length < 8) errors.password = "Password minimal 8 karakter.";
    else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = "Password harus mengandung huruf dan angka.";
    }
    if (confirmPassword !== password) errors.confirm_password = "Konfirmasi password tidak sama.";
    if (!termsAccepted) errors.terms = "Centang pernyataan sebelum membuat akun.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName.trim(), email: email.trim(), password }),
      });

      const data = (await response.json().catch(() => null)) as
        | (RegisterResponse & { fieldErrors?: Record<string, string[]> })
        | null;

      if (!response.ok) {
        if (data?.fieldErrors) {
          setFieldErrors({
            full_name: data.fieldErrors.full_name?.[0],
            email: data.fieldErrors.email?.[0],
            password: data.fieldErrors.password?.[0],
          });
        }
        setFormError(data?.error ?? "Pendaftaran gagal. Silakan coba lagi.");
        return;
      }

      if (data?.requiresConfirmation) {
        setAwaitingConfirmation(true);
        return;
      }

      toast({ title: "Akun berhasil dibuat", description: "Selamat datang di DHL SmartTrack AI!", variant: "success" });
      router.replace(nextPath || data?.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  if (awaitingConfirmation) {
    return (
      <div className="rounded-3xl border border-line bg-white p-7 text-center shadow-card sm:p-9">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-yellow/25 text-amber-800">
          <MailCheck className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">Cek email Anda</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Kami telah mengirimkan tautan konfirmasi ke <span className="font-semibold text-ink">{email}</span>.
          Buka tautan tersebut untuk mengaktifkan akun, lalu masuk.
        </p>
        <div className="mt-6 rounded-xl bg-canvas p-4 text-left text-xs leading-relaxed text-neutral-600 ring-1 ring-line/70">
          <p className="font-semibold text-ink">Tidak menemukan email?</p>
          <p className="mt-1">
            Periksa folder spam atau promosi. Jika Anda mengonfigurasi Supabase dengan konfirmasi email nonaktif,
            Anda dapat langsung masuk.
          </p>
        </div>
        <Link
          href="/login"
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-red px-5 text-sm font-semibold text-white transition hover:bg-brand-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/35 focus-visible:ring-offset-2"
        >
          Ke halaman masuk
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Buat akun customer</p>
      <h1 className="mt-2 text-[30px] font-extrabold tracking-tight text-ink sm:text-[34px]">
        Mulai pantau paket Anda
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Daftar gratis untuk menyimpan pengiriman, riwayat AI Assistant, dan keluhan dalam satu dashboard.
      </p>

      {!configured ? (
        <Alert variant="warning" title="Supabase belum dikonfigurasi" className="mt-6">
          Isi environment variables Supabase di <code className="rounded bg-black/5 px-1 py-0.5 text-xs">.env.local</code>{" "}
          lalu jalankan ulang server sebelum mendaftar.
        </Alert>
      ) : null}

      {formError ? (
        <Alert variant="error" className="mt-6">
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="full_name" className={labelClass}>
            Nama lengkap
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="full_name"
              name="full_name"
              autoComplete="name"
              placeholder="Contoh: Raka Pratama"
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                if (fieldErrors.full_name) setFieldErrors((current) => ({ ...current, full_name: undefined }));
              }}
              disabled={!configured || submitting}
              aria-invalid={Boolean(fieldErrors.full_name)}
              aria-describedby={fieldErrors.full_name ? "full_name-error" : undefined}
              className={cn(inputClass, "pl-10")}
            />
          </div>
          {fieldErrors.full_name ? (
            <p id="full_name-error" className={fieldErrorClass}>
              {fieldErrors.full_name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-email" className={labelClass}>
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="register-email"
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
              aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
              className={cn(inputClass, "pl-10")}
            />
          </div>
          {fieldErrors.email ? (
            <p id="register-email-error" className={fieldErrorClass}>
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-password" className={labelClass}>
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
              }}
              disabled={!configured || submitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby="password-hint"
              className={cn(inputClass, "pl-10 pr-11")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
            </button>
          </div>
          <div id="password-hint" className="mt-2 space-y-1.5">
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3].map((level) => (
                <span
                  key={level}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    password.length === 0
                      ? "bg-neutral-200"
                      : score >= level
                        ? score === 1
                          ? "bg-brand-red"
                          : score === 2
                            ? "bg-amber-400"
                            : "bg-emerald-500"
                        : "bg-neutral-200",
                  )}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {passwordRules.map((rule) => (
                <span
                  key={rule.label}
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px] font-medium",
                    rule.ok ? "text-emerald-700" : "text-neutral-500",
                  )}
                >
                  <Check className={cn("size-3", rule.ok ? "opacity-100" : "opacity-30")} aria-hidden="true" />
                  {rule.label}
                </span>
              ))}
            </div>
          </div>
          {fieldErrors.password ? <p className={fieldErrorClass}>{fieldErrors.password}</p> : null}
        </div>

        <div>
          <label htmlFor="confirm-password" className={labelClass}>
            Konfirmasi password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              id="confirm-password"
              name="confirm_password"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Ulangi password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldErrors.confirm_password) {
                  setFieldErrors((current) => ({ ...current, confirm_password: undefined }));
                }
              }}
              disabled={!configured || submitting}
              aria-invalid={Boolean(fieldErrors.confirm_password)}
              className={cn(inputClass, "pl-10 pr-11")}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((current) => !current)}
              className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
              aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
              tabIndex={-1}
            >
              {showConfirm ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
            </button>
          </div>
          {fieldErrors.confirm_password ? <p className={fieldErrorClass}>{fieldErrors.confirm_password}</p> : null}
        </div>

        <div>
          <label htmlFor="terms" className="flex cursor-pointer items-start gap-2.5 text-sm text-neutral-600">
            <input
              id="terms"
              type="checkbox"
              checked={termsAccepted}
              onChange={(event) => {
                setTermsAccepted(event.target.checked);
                if (fieldErrors.terms) setFieldErrors((current) => ({ ...current, terms: undefined }));
              }}
              disabled={!configured || submitting}
              className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-neutral-300 accent-brand-red"
            />
            <span>
              Saya memahami bahwa ini adalah <span className="font-semibold text-ink">prototype akademik</span> dan
              bersedia menggunakan data dummy untuk pengujian.
            </span>
          </label>
          {fieldErrors.terms ? <p className={fieldErrorClass}>{fieldErrors.terms}</p> : null}
        </div>

        <Button type="submit" variant="primary" size="lg" loading={submitting} disabled={!configured} className="mt-2 w-full">
          {submitting ? "Membuat akun…" : "Buat Akun"}
          {!submitting ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-600">
        Sudah punya akun?{" "}
        <Link
          href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
          className="font-bold text-brand-red underline-offset-4 hover:underline"
        >
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}
