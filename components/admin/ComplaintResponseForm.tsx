"use client";

import { Save, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { COMPLAINT_STATUSES, type ComplaintStatus } from "@/lib/constants";
import { fieldErrorClass, labelClass, textareaClass } from "@/lib/styles";
import { cn } from "@/lib/utils";

const MAX_RESPONSE = 3000;

const statusHelp: Record<ComplaintStatus, string> = {
  Open: "Keluhan baru diterima dan belum ditangani. Tanggapan boleh dikosongkan.",
  "In Progress": "Keluhan sedang ditangani. Berikan informasi awal agar pelanggan tahu perkembangannya.",
  Resolved: "Keluhan telah diselesaikan. Tanggapan wajib diisi (minimal 5 karakter).",
  Closed: "Keluhan ditutup. Tanggapan wajib diisi (minimal 5 karakter).",
};

export function ComplaintResponseForm({
  complaintId,
  initialStatus,
  initialResponse,
}: {
  complaintId: string;
  initialStatus: ComplaintStatus;
  initialResponse: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState<ComplaintStatus>(initialStatus);
  const [response, setResponse] = useState(initialResponse);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dirty = status !== initialStatus || response.trim() !== initialResponse.trim();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setResponseError(null);

    const trimmed = response.trim();
    if ((status === "Resolved" || status === "Closed") && trimmed.length < 5) {
      setResponseError("Tanggapan wajib diisi minimal 5 karakter untuk status Resolved atau Closed.");
      return;
    }
    if (trimmed.length > MAX_RESPONSE) {
      setResponseError(`Tanggapan maksimal ${MAX_RESPONSE} karakter.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, admin_response: trimmed || null }),
      });
      const data = (await res.json().catch(() => null)) as
        | { message?: string; error?: string; fieldErrors?: Record<string, string[]> }
        | null;

      if (!res.ok) {
        setResponseError(data?.fieldErrors?.admin_response?.[0] ?? null);
        setFormError(data?.error ?? "Keluhan gagal diperbarui. Silakan coba lagi.");
        return;
      }

      setResponse(trimmed);
      toast({
        title: "Perubahan tersimpan",
        description: data?.message ?? "Status dan tanggapan keluhan telah diperbarui.",
        variant: "success",
      });
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError ? <Alert variant="error">{formError}</Alert> : null}

      <fieldset>
        <legend className={labelClass}>Status penanganan</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {COMPLAINT_STATUSES.map((item) => {
            const checked = status === item;
            return (
              <label
                key={item}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition",
                  checked
                    ? "border-ink bg-ink text-white shadow-sm"
                    : "border-line bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50/70",
                )}
              >
                <input
                  type="radio"
                  name="complaint-status"
                  value={item}
                  checked={checked}
                  onChange={() => setStatus(item)}
                  disabled={submitting}
                  className="size-4 shrink-0 accent-brand-yellow"
                />
                <span className="text-sm font-bold">{item}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">{statusHelp[status]}</p>
      </fieldset>

      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="admin-response" className={labelClass}>
            Tanggapan untuk pelanggan
            {status === "Resolved" || status === "Closed" ? (
              <span className="text-brand-red"> *</span>
            ) : (
              <span className="ml-1 text-xs font-normal text-neutral-400">(opsional)</span>
            )}
          </label>
          <span
            className={cn(
              "mb-1.5 text-xs tabular-nums",
              response.length > MAX_RESPONSE ? "font-semibold text-brand-red" : "text-neutral-400",
            )}
          >
            {response.length}/{MAX_RESPONSE}
          </span>
        </div>
        <textarea
          id="admin-response"
          rows={7}
          value={response}
          onChange={(event) => {
            setResponse(event.target.value);
            if (responseError) setResponseError(null);
          }}
          disabled={submitting}
          maxLength={MAX_RESPONSE + 100}
          aria-invalid={Boolean(responseError)}
          placeholder="Tuliskan tanggapan yang jelas, sopan, dan dapat ditindaklanjuti oleh pelanggan…"
          className={textareaClass}
        />
        {responseError ? <p className={fieldErrorClass}>{responseError}</p> : null}
        <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
          Tanggapan akan langsung terlihat oleh pelanggan di halaman detail keluhan mereka. Jangan menuliskan
          informasi pribadi pelanggan lain atau janji yang belum dapat dipastikan.
        </p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-line/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-neutral-500">
          {dirty ? "Ada perubahan yang belum disimpan." : "Status dan tanggapan sudah sesuai data tersimpan."}
        </p>
        <Button type="submit" variant="primary" loading={submitting} disabled={!dirty}>
          {!submitting ? (
            initialResponse ? (
              <Save className="size-4" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )
          ) : null}
          {submitting ? "Menyimpan…" : "Simpan Status & Tanggapan"}
        </Button>
      </div>
    </form>
  );
}
