"use client";

import { Info, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { COMPLAINT_CATEGORIES } from "@/lib/constants";
import { COMPLAINT_CATEGORY_DESCRIPTIONS } from "@/lib/status";
import { fieldErrorClass, labelClass, selectClass, textareaClass } from "@/lib/styles";
import { cn } from "@/lib/utils";

export interface ComplaintShipmentOption {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: string;
}

const MAX_DESCRIPTION = 2000;

export function ComplaintForm({
  shipments,
  defaultShipmentId,
}: {
  shipments: ComplaintShipmentOption[];
  defaultShipmentId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [shipmentId, setShipmentId] = useState(defaultShipmentId ?? "");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<{ shipment_id?: string; category?: string; description?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: typeof errors = {};
    if (!shipmentId) nextErrors.shipment_id = "Pilih paket yang ingin dikeluhkan.";
    if (!category) nextErrors.category = "Pilih kategori keluhan.";
    if (description.trim().length < 10) nextErrors.description = "Deskripsi keluhan minimal 10 karakter.";
    else if (description.trim().length > MAX_DESCRIPTION) {
      nextErrors.description = `Deskripsi keluhan maksimal ${MAX_DESCRIPTION} karakter.`;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipment_id: shipmentId,
          category,
          description: description.trim(),
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            error?: string;
            data?: { id?: string };
            fieldErrors?: Record<string, string[]>;
          }
        | null;

      if (!response.ok) {
        if (data?.fieldErrors) {
          setErrors({
            shipment_id: data.fieldErrors.shipment_id?.[0],
            category: data.fieldErrors.category?.[0],
            description: data.fieldErrors.description?.[0],
          });
        }
        setFormError(data?.error ?? "Keluhan gagal dikirim. Silakan coba lagi.");
        return;
      }

      toast({
        title: "Keluhan berhasil dikirim",
        description: "Customer Service akan meninjau laporan Anda.",
        variant: "success",
      });
      if (data?.data?.id) {
        router.push(`/complaints/${data.data.id}`);
      } else {
        router.push("/complaints");
      }
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError ? <Alert variant="error">{formError}</Alert> : null}

      <div>
        <label htmlFor="complaint-shipment" className={labelClass}>
          Paket yang dikeluhkan <span className="text-brand-red">*</span>
        </label>
        <select
          id="complaint-shipment"
          value={shipmentId}
          onChange={(event) => {
            setShipmentId(event.target.value);
            if (errors.shipment_id) setErrors((current) => ({ ...current, shipment_id: undefined }));
          }}
          disabled={submitting}
          aria-invalid={Boolean(errors.shipment_id)}
          aria-describedby={errors.shipment_id ? "complaint-shipment-error" : "complaint-shipment-hint"}
          className={selectClass}
        >
          <option value="">— Pilih paket —</option>
          {shipments.map((shipment) => (
            <option key={shipment.id} value={shipment.id}>
              {shipment.tracking_number} · {shipment.origin} → {shipment.destination} ({shipment.status})
            </option>
          ))}
        </select>
        {errors.shipment_id ? (
          <p id="complaint-shipment-error" className={fieldErrorClass}>
            {errors.shipment_id}
          </p>
        ) : (
          <p id="complaint-shipment-hint" className="mt-1.5 text-xs text-neutral-500">
            Hanya paket yang tercatat pada akun Anda yang dapat dipilih.
          </p>
        )}
      </div>

      <fieldset>
        <legend className={labelClass}>
          Kategori keluhan <span className="text-brand-red">*</span>
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Kategori keluhan">
          {COMPLAINT_CATEGORIES.map((item) => {
            const checked = category === item;
            return (
              <label
                key={item}
                className={cn(
                  "relative flex cursor-pointer gap-3 rounded-xl border p-3.5 transition",
                  checked
                    ? "border-brand-red bg-red-50/50 ring-2 ring-brand-red/10"
                    : "border-line bg-white hover:border-neutral-300 hover:bg-neutral-50/60",
                )}
              >
                <input
                  type="radio"
                  name="category"
                  value={item}
                  checked={checked}
                  onChange={() => {
                    setCategory(item);
                    if (errors.category) setErrors((current) => ({ ...current, category: undefined }));
                  }}
                  disabled={submitting}
                  className="mt-0.5 size-4 shrink-0 accent-brand-red"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{item}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-neutral-500">
                    {COMPLAINT_CATEGORY_DESCRIPTIONS[item]}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.category ? <p className={fieldErrorClass}>{errors.category}</p> : null}
      </fieldset>

      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="complaint-description" className={labelClass}>
            Deskripsi masalah <span className="text-brand-red">*</span>
          </label>
          <span
            className={cn(
              "mb-1.5 text-xs tabular-nums",
              description.length > MAX_DESCRIPTION ? "font-semibold text-brand-red" : "text-neutral-400",
            )}
          >
            {description.length}/{MAX_DESCRIPTION}
          </span>
        </div>
        <textarea
          id="complaint-description"
          rows={6}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            if (errors.description) setErrors((current) => ({ ...current, description: undefined }));
          }}
          disabled={submitting}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "complaint-description-error" : "complaint-description-hint"}
          placeholder="Ceritakan kronologi kendala secara jelas: apa yang terjadi, kapan, dan dampaknya bagi Anda…"
          className={textareaClass}
        />
        {errors.description ? (
          <p id="complaint-description-error" className={fieldErrorClass}>
            {errors.description}
          </p>
        ) : (
          <p id="complaint-description-hint" className="mt-1.5 text-xs leading-relaxed text-neutral-500">
            Minimal 10 karakter. Jangan cantumkan data pribadi yang sensitif seperti nomor kartu atau password.
          </p>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900">
        <Info className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden="true" />
        <p>
          Setelah dikirim, keluhan akan berstatus <span className="font-semibold">Open</span>. Tim Customer Service
          dapat mengubahnya menjadi <span className="font-semibold">In Progress</span>, lalu{" "}
          <span className="font-semibold">Resolved</span> atau <span className="font-semibold">Closed</span> beserta
          tanggapan. Anda dapat memantau semuanya di halaman My Complaints.
        </p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-line/70 pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => router.push("/complaints")}
          disabled={submitting}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-line transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:opacity-50"
        >
          Batal
        </button>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          {submitting ? "Mengirim keluhan…" : "Kirim Keluhan"}
          {!submitting ? <Send className="size-4" aria-hidden="true" /> : null}
        </Button>
      </div>
    </form>
  );
}
