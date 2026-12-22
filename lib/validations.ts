import { z } from "zod";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  MAX_CHAT_MESSAGE_LENGTH,
  SHIPMENT_STATUSES,
  TRACKING_NUMBER_REGEX,
} from "@/lib/constants";
import { normalizeTrackingNumber } from "@/lib/utils";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} wajib diisi.` })
    .trim()
    .min(min, { error: `${label} minimal ${min} karakter.` })
    .max(max, { error: `${label} maksimal ${max} karakter.` });

export const emailSchema = z
  .string({ error: "Email wajib diisi." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Format email tidak valid." }));

export const passwordSchema = z
  .string({ error: "Password wajib diisi." })
  .min(8, { error: "Password minimal 8 karakter." })
  .max(72, { error: "Password maksimal 72 karakter." })
  .regex(/[A-Za-z]/, { error: "Password harus mengandung minimal satu huruf." })
  .regex(/[0-9]/, { error: "Password harus mengandung minimal satu angka." });

export const fullNameSchema = trimmed(2, 100, "Nama lengkap");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Password wajib diisi." }).min(1, { error: "Password wajib diisi." }),
});

export const registerSchema = z.object({
  full_name: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const trackingNumberSchema = z
  .string({ error: "Nomor resi wajib diisi." })
  .transform(normalizeTrackingNumber)
  .pipe(
    z
      .string()
      .regex(TRACKING_NUMBER_REGEX, {
        error: "Format nomor resi tidak valid. Contoh yang benar: DHL123456789.",
      }),
  );

const dateOnlySchema = z
  .string({ error: "Estimasi kedatangan wajib diisi." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Format estimasi kedatangan tidak valid." })
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    },
    { error: "Tanggal estimasi kedatangan tidak valid." },
  );

export const shipmentInputSchema = z.object({
  tracking_number: trackingNumberSchema,
  customer_id: z.uuid({ error: "Pelanggan wajib dipilih." }),
  sender_name: trimmed(2, 100, "Nama pengirim"),
  receiver_name: trimmed(2, 100, "Nama penerima"),
  origin: trimmed(2, 100, "Kota asal"),
  destination: trimmed(2, 100, "Kota tujuan"),
  status: z.enum(SHIPMENT_STATUSES, { error: "Status pengiriman tidak valid." }),
  estimated_delivery: dateOnlySchema,
});

export const shipmentUpdateSchema = shipmentInputSchema;

const eventTimeSchema = z
  .string({ error: "Waktu event wajib diisi." })
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    error: "Waktu event tidak valid.",
  })
  .refine((value) => Date.parse(value) <= Date.now() + 5 * 60 * 1000, {
    error: "Waktu event tidak boleh di masa depan.",
  });

export const trackingEventSchema = z.object({
  location: trimmed(2, 100, "Lokasi"),
  status: z.enum(SHIPMENT_STATUSES, { error: "Status event tidak valid." }),
  description: trimmed(5, 500, "Deskripsi"),
  event_time: eventTimeSchema,
});

export const complaintCreateSchema = z.object({
  shipment_id: z.uuid({ error: "Paket wajib dipilih." }),
  category: z.enum(COMPLAINT_CATEGORIES, { error: "Kategori keluhan tidak valid." }),
  description: trimmed(10, 2000, "Deskripsi keluhan"),
});

export const complaintUpdateSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES, { error: "Status keluhan tidak valid." }),
  admin_response: z
    .string()
    .trim()
    .max(3000, { error: "Tanggapan admin maksimal 3000 karakter." })
    .nullable()
    .optional(),
});

export const profileUpdateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_name"),
    full_name: fullNameSchema,
  }),
  z.object({
    action: z.literal("change_password"),
    current_password: z.string().min(1, { error: "Password saat ini wajib diisi." }),
    new_password: passwordSchema,
  }),
]);

export const chatRequestSchema = z.object({
  message: trimmed(1, MAX_CHAT_MESSAGE_LENGTH, "Pesan"),
  shipment_id: z.uuid({ error: "Konteks paket tidak valid." }).nullable().optional(),
});

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const firstPath = issue.path[0];
    const key = firstPath === undefined ? "_form" : String(firstPath);
    const existing = result[key] ?? [];
    existing.push(issue.message);
    result[key] = existing;
  }
  return result;
}

export function firstIssueMessage(error: z.ZodError, fallback = "Data tidak valid."): string {
  return error.issues[0]?.message ?? fallback;
}
