"use client";

import { Check, Eye, EyeOff, KeyRound, Save, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { fieldErrorClass, inputClass, labelClass } from "@/lib/styles";
import { cn } from "@/lib/utils";

interface ApiResult {
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

async function patchProfile(payload: Record<string, unknown>): Promise<{ ok: boolean; data: ApiResult | null }> {
  const response = await fetch("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => null)) as ApiResult | null;
  return { ok: response.ok, data };
}

export function ProfileNameForm({
  initialName,
  email,
}: {
  initialName: string;
  email: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dirty = fullName.trim() !== initialName.trim();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFieldError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (trimmedName.length > 100) {
      setFieldError("Nama lengkap maksimal 100 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const { ok, data } = await patchProfile({ action: "update_name", full_name: trimmedName });
      if (!ok) {
        setError(data?.error ?? "Nama profil gagal diperbarui.");
        setFieldError(data?.fieldErrors?.full_name?.[0] ?? null);
        return;
      }
      setFullName(trimmedName);
      toast({ title: "Profil diperbarui", description: "Nama lengkap Anda berhasil disimpan.", variant: "success" });
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}

      <div>
        <label htmlFor="profile-full-name" className={labelClass}>
          Nama lengkap
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <input
            id="profile-full-name"
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            disabled={submitting}
            autoComplete="name"
            aria-invalid={Boolean(fieldError)}
            className={cn(inputClass, "pl-10")}
          />
        </div>
        {fieldError ? <p className={fieldErrorClass}>{fieldError}</p> : null}
      </div>

      <div>
        <label htmlFor="profile-email" className={labelClass}>
          Email
        </label>
        <input id="profile-email" value={email} disabled readOnly className={inputClass} />
        <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
          Email terikat dengan akun autentikasi dan tidak dapat diubah dari halaman ini.
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="dark" loading={submitting} disabled={!dirty}>
          {!submitting ? <Save className="size-4" aria-hidden="true" /> : null}
          {submitting ? "Menyimpan…" : "Simpan Perubahan"}
        </Button>
      </div>
    </form>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
  placeholder,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  disabled: boolean;
  placeholder: string;
  error?: string | null;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <KeyRound
          className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
          aria-hidden="true"
        />
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className={cn(inputClass, "pl-10 pr-11")}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          tabIndex={-1}
          aria-label={visible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
          className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
        >
          {visible ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
        </button>
      </div>
      {error ? <p className={fieldErrorClass}>{error}</p> : null}
    </div>
  );
}

export function PasswordForm() {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ current_password?: string; new_password?: string; confirm_password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rules = [
    { label: "Minimal 8 karakter", ok: newPassword.length >= 8 },
    { label: "Mengandung huruf dan angka", ok: /[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword) },
  ];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: typeof errors = {};
    if (!currentPassword) nextErrors.current_password = "Password saat ini wajib diisi.";
    if (newPassword.length < 8) nextErrors.new_password = "Password baru minimal 8 karakter.";
    else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      nextErrors.new_password = "Password baru harus mengandung huruf dan angka.";
    } else if (newPassword === currentPassword) {
      nextErrors.new_password = "Password baru harus berbeda dari password saat ini.";
    }
    if (confirmPassword !== newPassword) nextErrors.confirm_password = "Konfirmasi password tidak sama.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const { ok, data } = await patchProfile({
        action: "change_password",
        current_password: currentPassword,
        new_password: newPassword,
      });

      if (!ok) {
        setErrors({
          current_password: data?.fieldErrors?.current_password?.[0],
          new_password: data?.fieldErrors?.new_password?.[0],
        });
        setFormError(data?.error ?? "Password gagal diperbarui.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        title: "Password diperbarui",
        description: "Gunakan password baru pada login berikutnya.",
        variant: "success",
      });
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? <Alert variant="error">{formError}</Alert> : null}

      <PasswordInput
        id="current-password"
        label="Password saat ini"
        value={currentPassword}
        onChange={(value) => {
          setCurrentPassword(value);
          if (errors.current_password) setErrors((current) => ({ ...current, current_password: undefined }));
        }}
        autoComplete="current-password"
        disabled={submitting}
        placeholder="Masukkan password saat ini"
        error={errors.current_password}
      />

      <PasswordInput
        id="new-password"
        label="Password baru"
        value={newPassword}
        onChange={(value) => {
          setNewPassword(value);
          if (errors.new_password) setErrors((current) => ({ ...current, new_password: undefined }));
        }}
        autoComplete="new-password"
        disabled={submitting}
        placeholder="Minimal 8 karakter, huruf dan angka"
        error={errors.new_password}
      />

      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {rules.map((rule) => (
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

      <PasswordInput
        id="confirm-new-password"
        label="Konfirmasi password baru"
        value={confirmPassword}
        onChange={(value) => {
          setConfirmPassword(value);
          if (errors.confirm_password) setErrors((current) => ({ ...current, confirm_password: undefined }));
        }}
        autoComplete="new-password"
        disabled={submitting}
        placeholder="Ulangi password baru"
        error={errors.confirm_password}
      />

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="dark"
          loading={submitting}
          disabled={!currentPassword || !newPassword || !confirmPassword}
        >
          {!submitting ? <KeyRound className="size-4" aria-hidden="true" /> : null}
          {submitting ? "Memperbarui…" : "Perbarui Password"}
        </Button>
      </div>
    </form>
  );
}
