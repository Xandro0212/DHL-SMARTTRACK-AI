"use client";

import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, TriangleAlert, UserRound } from "lucide-react";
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

const DEMO_ACCOUNTS = [
  {
    id: "customer",
    label: "Customer",
    name: "Raka Pratama",
    email: "customer@demo.dhl.test",
    password: "DemoDHL2026!",
    role: "customer",
    dashboard: "/dashboard",
  },
  {
    id: "customer2",
    label: "Customer 2",
    name: "Sinta Maharani",
    email: "customer2@demo.dhl.test",
    password: "DemoDHL2026!",
    role: "customer",
    dashboard: "/dashboard",
  },
  {
    id: "admin",
    label: "Admin / CS",
    name: "Admin Customer Service",
    email: "admin@demo.dhl.test",
    password: "DemoDHL2026!",
    role: "admin",
    dashboard: "/admin",
  },
] as const;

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
  const [selectedDemo, setSelectedDemo] = useState<string | null>(null);

  const fillDemoAccount = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    if (!configured || submitting) return;
    setEmail(account.email);
    setPassword(account.password);
    setFieldErrors({});
    setFormError(null);
    setShowPassword(false);
    setSelectedDemo(account.id);
  };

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

      <div className="mt-5 rounded-2xl border border-brand-yellow/70 bg-brand-yellow/10 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-ink">
            <Sparkles className="size-4 text-brand-red" aria-hidden="true" />
            Masuk cepat akun demo
          </p>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-brand-yellow/60">
            Data dummy
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-neutral-600">
          Klik salah satu akun untuk mengisi email &amp; password otomatis, lalu klik{" "}
          <span className="font-semibold text-ink">Masuk</span>.
        </p>

        <div className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((account) => {
            const selected = selectedDemo === account.id;
            const isAdmin = account.role === "admin";
            return (
              <button
                key={account.id}
                type="button"
                onClick={() => fillDemoAccount(account)}
                disabled={!configured || submitting}
                aria-pressed={selected}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border bg-white p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:cursor-not-allowed disabled:opacity-55",
                  selected
                    ? "border-brand-red ring-2 ring-brand-red/10"
                    : "border-line hover:border-neutral-300 hover:shadow-soft",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    isAdmin ? "bg-ink text-brand-yellow" : "bg-brand-yellow/30 text-amber-900",
                  )}
                  aria-hidden="true"
                >
                  {isAdmin ? <ShieldCheck className="size-4" /> : <UserRound className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-ink">
                    {account.label} <span className="font-medium text-neutral-500">· {account.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-neutral-500">{account.email}</span>
                </span>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider",
                    selected ? "text-emerald-700" : "text-brand-red",
                  )}
                >
                  {selected ? (
                    <>
                      Terisi <Check className="size-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Isi <ArrowRight className="size-3.5" aria-hidden="true" />
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {selectedDemo ? (
          <p role="status" className="mt-2.5 text-xs font-medium text-emerald-700">
            Akun demo terisi. Klik tombol <span className="font-bold">Masuk</span> di bawah untuk membuka dashboard.
          </p>
        ) : null}
      </div>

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
                if (selectedDemo) setSelectedDemo(null);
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
                if (selectedDemo) setSelectedDemo(null);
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
            . Akun demo di atas hanya untuk prototype akademik dengan data dummy.
          </span>
        </p>
      </div>
    </div>
  );
}
