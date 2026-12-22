import "server-only";
import type { ShipmentStatus } from "@/lib/constants";
import { trackingNumberSchema } from "@/lib/validations";
import { maskName, normalizeTrackingNumber } from "@/lib/utils";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { SessionUser, TrackingResult } from "@/types";

export type TrackingLookup =
  | { ok: true; data: TrackingResult }
  | { ok: false; reason: "invalid" | "config" | "not_found" | "error"; message: string };

interface TrackingRow {
  id: string;
  tracking_number: string;
  customer_id: string;
  sender_name: string;
  receiver_name: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  created_at: string;
  updated_at: string;
  tracking_events:
    | {
        id: string;
        location: string;
        status: ShipmentStatus;
        description: string;
        event_time: string;
      }[]
    | null;
}

type Viewer = Pick<SessionUser, "id" | "role"> | null | undefined;

/**
 * Mengambil data tracking berdasarkan nomor resi.
 *
 * Akses tabel shipments untuk anon dicabut oleh RLS, sehingga lookup publik
 * dilakukan lewat service role di server. Fungsi ini MEMBATASI field yang
 * dikembalikan: nama pengirim/penerima disamarkan kecuali viewer adalah pemilik
 * atau admin. customer_id tidak pernah dikembalikan.
 */
export async function getTrackingByNumber(
  rawTrackingNumber: string,
  viewer?: Viewer,
): Promise<TrackingLookup> {
  const parsed = trackingNumberSchema.safeParse(rawTrackingNumber);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid",
      message: "Format nomor resi tidak valid. Gunakan format seperti DHL123456789.",
    };
  }
  const trackingNumber = normalizeTrackingNumber(parsed.data);

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      reason: "config",
      message:
        "Layanan tracking belum dikonfigurasi di server. Pastikan environment variables Supabase sudah lengkap.",
    };
  }

  try {
    const { data, error } = await admin
      .from("shipments")
      .select(
        "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at, tracking_events(id, location, status, description, event_time)",
      )
      .eq("tracking_number", trackingNumber)
      .maybeSingle();

    if (error) {
      console.error("Tracking lookup error:", error.message);
      return {
        ok: false,
        reason: "error",
        message: "Data pengiriman tidak dapat diambil saat ini. Silakan coba beberapa saat lagi.",
      };
    }

    if (!data) {
      return {
        ok: false,
        reason: "not_found",
        message: `Nomor resi ${trackingNumber} tidak ditemukan. Periksa kembali penulisan nomor resi Anda.`,
      };
    }

    const row = data as unknown as TrackingRow;
    const access = viewer?.role === "admin" ? "admin" : viewer?.id === row.customer_id ? "owner" : "public";
    const isMasked = access === "public";
    const events = [...(row.tracking_events ?? [])]
      .sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime())
      .map((event) => ({
        id: event.id,
        location: event.location,
        status: event.status,
        description: event.description,
        event_time: event.event_time,
      }));

    const result: TrackingResult = {
      tracking_number: row.tracking_number,
      status: row.status,
      origin: row.origin,
      destination: row.destination,
      estimated_delivery: row.estimated_delivery,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sender_name: isMasked ? maskName(row.sender_name) : row.sender_name,
      receiver_name: isMasked ? maskName(row.receiver_name) : row.receiver_name,
      events,
      access,
      is_masked: isMasked,
    };

    if (access !== "public") {
      result.shipment_id = row.id;
    }

    return { ok: true, data: result };
  } catch (error) {
    console.error("Tracking lookup exception:", error);
    return {
      ok: false,
      reason: "error",
      message: "Data pengiriman tidak dapat diambil saat ini. Silakan coba beberapa saat lagi.",
    };
  }
}
