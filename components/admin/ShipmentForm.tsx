"use client";

import { Info, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import {
  SHIPMENT_STATUSES,
  TRACKING_NUMBER_REGEX,
  type ShipmentStatus,
} from "@/lib/constants";
import { SHIPMENT_STATUS_META } from "@/lib/status";
import { fieldErrorClass, inputClass, labelClass, selectClass } from "@/lib/styles";
import { cn, normalizeTrackingNumber } from "@/lib/utils";

export interface ShipmentCustomerOption {
  id: string;
  full_name: string;
  email: string;
}

export interface ShipmentFormValues {
  tracking_number: string;
  customer_id: string;
  sender_name: string;
  receiver_name: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string;
}

type FormErrors = Partial<Record<keyof ShipmentFormValues, string>>;

export function ShipmentForm({
  mode,
  shipmentId,
  initialValues,
  customers,
}: {
  mode: "create" | "edit";
  shipmentId?: string;
  initialValues?: ShipmentFormValues;
  customers: ShipmentCustomerOption[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = useState<ShipmentFormValues>(
    initialValues ?? {
      tracking_number: "",
      customer_id: "",
      sender_name: "",
      receiver_name: "",
      origin: "",
      destination: "",
      status: "Shipment Created",
      estimated_delivery: "",
    },
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = <K extends keyof ShipmentFormValues>(key: K, value: ShipmentFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const tracking = normalizeTrackingNumber(values.tracking_number);
    if (!tracking) next.tracking_number = "Nomor resi wajib diisi.";
    else if (!TRACKING_NUMBER_REGEX.test(tracking)) {
      next.tracking_number = "Format tidak valid. Gunakan DHL diikuti 9–12 digit angka.";
    }
    if (!values.customer_id) next.customer_id = "Pelanggan wajib dipilih.";
    if (values.sender_name.trim().length < 2) next.sender_name = "Nama pengirim minimal 2 karakter.";
    if (values.receiver_name.trim().length < 2) next.receiver_name = "Nama penerima minimal 2 karakter.";
    if (values.origin.trim().length < 2) next.origin = "Kota asal minimal 2 karakter.";
    if (values.destination.trim().length < 2) next.destination = "Kota tujuan minimal 2 karakter.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.estimated_delivery)) {
      next.estimated_delivery = "Estimasi kedatangan wajib diisi.";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const payload: ShipmentFormValues = {
      ...values,
      tracking_number: normalizeTrackingNumber(values.tracking_number),
      sender_name: values.sender_name.trim(),
      receiver_name: values.receiver_name.trim(),
      origin: values.origin.trim(),
      destination: values.destination.trim(),
    };

    try {
      const url = mode === "create" ? "/api/admin/shipments" : `/api/admin/shipments/${shipmentId}`;
      const response = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            warning?: string | null;
            error?: string;
            data?: { id?: string };
            fieldErrors?: Record<string, string[]>;
          }
        | null;

      if (!response.ok) {
        if (data?.fieldErrors) {
          const mapped: FormErrors = {};
          for (const key of Object.keys(values) as (keyof ShipmentFormValues)[]) {
            const message = data.fieldErrors[key]?.[0];
            if (message) mapped[key] = message;
          }
          setErrors(mapped);
        }
        setFormError(data?.error ?? "Data pengiriman gagal disimpan. Silakan coba lagi.");
        return;
      }

      const targetId = mode === "create" ? data?.data?.id : shipmentId;
      toast({
        title: mode === "create" ? "Pengiriman berhasil dibuat" : "Pengiriman berhasil diperbarui",
        description: data?.warning ?? data?.message ?? "Perubahan telah disimpan.",
        variant: data?.warning ? "info" : "success",
        duration: data?.warning ? 6500 : 4500,
      });
      router.push(targetId ? `/admin/shipments/${targetId}` : "/admin/shipments");
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = SHIPMENT_STATUS_META[values.status];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError ? <Alert variant="error">{formError}</Alert> : null}

      {customers.length === 0 ? (
        <Alert variant="warning" title="Belum ada akun customer">
          Pengiriman harus ditugaskan ke akun customer. Daftarkan minimal satu akun customer terlebih dahulu.
        </Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="shipment-tracking" className={labelClass}>
            Nomor resi <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-tracking"
            value={values.tracking_number}
            onChange={(event) => update("tracking_number", event.target.value.toUpperCase())}
            onBlur={(event) => update("tracking_number", normalizeTrackingNumber(event.target.value))}
            placeholder="DHL123456789"
            maxLength={20}
            disabled={submitting}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.tracking_number)}
            aria-describedby={errors.tracking_number ? "shipment-tracking-error" : "shipment-tracking-hint"}
            className={cn(inputClass, "font-semibold tracking-wide")}
          />
          {errors.tracking_number ? (
            <p id="shipment-tracking-error" className={fieldErrorClass}>
              {errors.tracking_number}
            </p>
          ) : (
            <p id="shipment-tracking-hint" className="mt-1.5 text-xs text-neutral-500">
              Awalan DHL diikuti 9–12 digit angka. Harus unik di seluruh sistem.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="shipment-customer" className={labelClass}>
            Pelanggan <span className="text-brand-red">*</span>
          </label>
          <select
            id="shipment-customer"
            value={values.customer_id}
            onChange={(event) => update("customer_id", event.target.value)}
            disabled={submitting || customers.length === 0}
            aria-invalid={Boolean(errors.customer_id)}
            className={selectClass}
          >
            <option value="">— Pilih akun customer —</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.full_name} · {customer.email}
              </option>
            ))}
          </select>
          {errors.customer_id ? <p className={fieldErrorClass}>{errors.customer_id}</p> : null}
        </div>

        <div>
          <label htmlFor="shipment-sender" className={labelClass}>
            Nama pengirim <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-sender"
            value={values.sender_name}
            onChange={(event) => update("sender_name", event.target.value)}
            placeholder="Contoh: Toko Sinar Abadi"
            maxLength={100}
            disabled={submitting}
            aria-invalid={Boolean(errors.sender_name)}
            className={inputClass}
          />
          {errors.sender_name ? <p className={fieldErrorClass}>{errors.sender_name}</p> : null}
        </div>

        <div>
          <label htmlFor="shipment-receiver" className={labelClass}>
            Nama penerima <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-receiver"
            value={values.receiver_name}
            onChange={(event) => update("receiver_name", event.target.value)}
            placeholder="Contoh: Raka Pratama"
            maxLength={100}
            disabled={submitting}
            aria-invalid={Boolean(errors.receiver_name)}
            className={inputClass}
          />
          {errors.receiver_name ? <p className={fieldErrorClass}>{errors.receiver_name}</p> : null}
        </div>

        <div>
          <label htmlFor="shipment-origin" className={labelClass}>
            Kota asal <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-origin"
            value={values.origin}
            onChange={(event) => update("origin", event.target.value)}
            placeholder="Contoh: Jakarta"
            maxLength={100}
            disabled={submitting}
            aria-invalid={Boolean(errors.origin)}
            className={inputClass}
          />
          {errors.origin ? <p className={fieldErrorClass}>{errors.origin}</p> : null}
        </div>

        <div>
          <label htmlFor="shipment-destination" className={labelClass}>
            Kota tujuan <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-destination"
            value={values.destination}
            onChange={(event) => update("destination", event.target.value)}
            placeholder="Contoh: Surabaya"
            maxLength={100}
            disabled={submitting}
            aria-invalid={Boolean(errors.destination)}
            className={inputClass}
          />
          {errors.destination ? <p className={fieldErrorClass}>{errors.destination}</p> : null}
        </div>

        <div>
          <label htmlFor="shipment-status" className={labelClass}>
            Status pengiriman <span className="text-brand-red">*</span>
          </label>
          <select
            id="shipment-status"
            value={values.status}
            onChange={(event) => update("status", event.target.value as ShipmentStatus)}
            disabled={submitting}
            className={selectClass}
          >
            {SHIPMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">{statusMeta.description}</p>
        </div>

        <div>
          <label htmlFor="shipment-eta" className={labelClass}>
            Estimasi kedatangan <span className="text-brand-red">*</span>
          </label>
          <input
            id="shipment-eta"
            type="date"
            value={values.estimated_delivery}
            onChange={(event) => update("estimated_delivery", event.target.value)}
            disabled={submitting}
            aria-invalid={Boolean(errors.estimated_delivery)}
            className={inputClass}
          />
          {errors.estimated_delivery ? (
            <p className={fieldErrorClass}>{errors.estimated_delivery}</p>
          ) : (
            <p className="mt-1.5 text-xs text-neutral-500">Tanggal kalender, tanpa jam.</p>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900">
        <Info className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden="true" />
        <p>
          {mode === "create"
            ? "Saat pengiriman dibuat, sistem otomatis menambahkan satu tracking event awal sesuai status dan kota asal. Event berikutnya dapat ditambahkan di halaman detail."
            : "Jika status diubah dari status sebelumnya, sistem otomatis menambahkan tracking event baru di kota tujuan. Event juga dapat ditambah, diedit, atau dihapus di halaman detail."}
        </p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-line/70 pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() =>
            router.push(mode === "create" ? "/admin/shipments" : `/admin/shipments/${shipmentId}`)
          }
          disabled={submitting}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-line transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:opacity-50"
        >
          Batal
        </button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          disabled={customers.length === 0}
        >
          {!submitting ? <Save className="size-4" aria-hidden="true" /> : null}
          {submitting
            ? "Menyimpan…"
            : mode === "create"
              ? "Simpan Pengiriman"
              : "Simpan Perubahan"}
        </Button>
      </div>
    </form>
  );
}
