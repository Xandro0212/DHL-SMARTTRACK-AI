import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CHAT_HISTORY_LIMIT,
  TRACKING_NUMBER_GLOBAL_REGEX,
  type ShipmentStatus,
} from "@/lib/constants";
import type { AiHistoryTurn } from "@/lib/gemini";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { SessionUser } from "@/types";

const SHIPMENT_CONTEXT_SELECT =
  "id, tracking_number, customer_id, origin, destination, status, estimated_delivery, created_at, updated_at, tracking_events(location, status, description, event_time)";

const MAX_TRACKING_NUMBERS = 3;
const MAX_CONTEXT_SHIPMENTS = 5;
const MAX_EVENTS_PER_SHIPMENT = 10;

interface ContextEventRow {
  location: string;
  status: ShipmentStatus;
  description: string;
  event_time: string;
}

interface ContextShipmentRow {
  id: string;
  tracking_number: string;
  customer_id: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  created_at: string;
  updated_at: string;
  tracking_events: ContextEventRow[] | null;
}

export type ChatContextResult =
  | {
      ok: true;
      contextText: string;
      history: AiHistoryTurn[];
      primaryShipmentId: string | null;
      trackingNumbers: string[];
      resolvedShipmentIds: string[];
    }
  | {
      ok: false;
      reason: "shipment_not_accessible" | "database_error";
      message: string;
    };

function extractTrackingNumbers(message: string): string[] {
  const regex = new RegExp(TRACKING_NUMBER_GLOBAL_REGEX.source, "gi");
  const found = (message.match(regex) ?? []).map((item) => item.toUpperCase());
  return Array.from(new Set(found)).slice(0, MAX_TRACKING_NUMBERS);
}

async function fetchOwnRecentShipments(
  supabase: SupabaseClient,
  userId: string,
): Promise<ContextShipmentRow[]> {
  const { data, error } = await supabase
    .from("shipments")
    .select(SHIPMENT_CONTEXT_SELECT)
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_CONTEXT_SHIPMENTS);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ContextShipmentRow[];
}

async function fetchShipmentsByTrackingNumbers(
  admin: SupabaseClient,
  trackingNumbers: string[],
): Promise<ContextShipmentRow[]> {
  if (trackingNumbers.length === 0) return [];
  const { data, error } = await admin
    .from("shipments")
    .select(SHIPMENT_CONTEXT_SELECT)
    .in("tracking_number", trackingNumbers)
    .limit(MAX_TRACKING_NUMBERS);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ContextShipmentRow[];
}

async function fetchExplicitShipment(
  supabase: SupabaseClient,
  shipmentId: string,
): Promise<ContextShipmentRow | null> {
  const { data, error } = await supabase
    .from("shipments")
    .select(SHIPMENT_CONTEXT_SELECT)
    .eq("id", shipmentId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as ContextShipmentRow | null) ?? null;
}

async function fetchChatHistory(
  supabase: SupabaseClient,
  userId: string,
): Promise<AiHistoryTurn[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("sender, message")
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(CHAT_HISTORY_LIMIT);

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as { sender: "user" | "assistant"; message: string }[];
  const turns: AiHistoryTurn[] = rows.reverse().map((row) => ({
    role: row.sender === "assistant" ? "model" : "user",
    text: row.message,
  }));

  // Kirim hanya pasangan user→model yang lengkap dan berurutan.
  // Pesan pengguna yang gagal dijawab (mis. Gemini gangguan) tidak boleh
  // tertinggal di akhir riwayat karena dapat membuat model menjawab ulang
  // pertanyaan lama alih-alih pertanyaan terbaru.
  const cleaned: AiHistoryTurn[] = [];
  for (const turn of turns) {
    const previous = cleaned[cleaned.length - 1];
    if (turn.role === "user") {
      if (previous?.role === "user") cleaned.pop();
      cleaned.push(turn);
    } else if (previous?.role === "user") {
      cleaned.push(turn);
    }
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].role === "user") {
    cleaned.pop();
  }
  return cleaned;
}

/**
 * Menyusun konteks pengiriman yang boleh diakses pengguna untuk dikirim ke Gemini.
 *
 * - Data akun sendiri diambil memakai session pengguna (RLS).
 * - Nomor resi yang disebut di pesan diambil melalui service role, tetapi hanya
 *   field publik yang dimasukkan ke konteks (tanpa nama, email, atau customer_id).
 * - Riwayat percakapan diambil terbatas (CHAT_HISTORY_LIMIT pesan terakhir).
 */
export async function buildChatContext({
  supabase,
  admin,
  user,
  message,
  shipmentId,
}: {
  supabase: SupabaseClient;
  admin: SupabaseClient;
  user: SessionUser;
  message: string;
  shipmentId?: string | null;
}): Promise<ChatContextResult> {
  try {
    const trackingNumbers = extractTrackingNumbers(message);

    let explicitRow: ContextShipmentRow | null = null;
    if (shipmentId) {
      explicitRow = await fetchExplicitShipment(supabase, shipmentId);
      if (!explicitRow) {
        return {
          ok: false,
          reason: "shipment_not_accessible",
          message: "Konteks paket tidak ditemukan atau bukan milik akun Anda.",
        };
      }
    }

    const trackedRows = await fetchShipmentsByTrackingNumbers(admin, trackingNumbers);
    const needsOwnList = !explicitRow && trackingNumbers.length === 0;
    const ownRows = needsOwnList ? await fetchOwnRecentShipments(supabase, user.id) : [];

    // Gabungkan tanpa duplikasi, utamakan konteks yang paling relevan.
    const seen = new Set<string>();
    const rows: ContextShipmentRow[] = [];
    for (const row of [...(explicitRow ? [explicitRow] : []), ...trackedRows, ...ownRows]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      rows.push(row);
      if (rows.length >= MAX_CONTEXT_SHIPMENTS) break;
    }

    const unresolved = trackingNumbers.filter(
      (number) => !rows.some((row) => row.tracking_number === number),
    );

    let note =
      "Gunakan hanya data pada blok ini. 'milik_pengguna' bernilai false berarti paket tersebut bukan milik akun pengguna; jelaskan hanya berdasarkan data publik yang tersedia dan jangan menyebut data pribadi siapa pun.";
    if (rows.length === 0 && unresolved.length === 0) {
      note +=
        " Pengguna belum memiliki paket yang terdaftar di akunnya dan tidak menyebut nomor resi yang dapat diverifikasi. Sampaikan hal itu dengan jujur.";
    }
    if (unresolved.length > 0) {
      note +=
        " Nomor resi pada 'nomor_resi_tidak_ditemukan' tidak ada di database. Katakan dengan jujur bahwa nomor tersebut tidak ditemukan.";
    }
    note +=
      " Semua waktu pada konteks ini sudah dikonversi ke WIB (Asia/Jakarta, UTC+7). Saat menyebut tanggal atau jam, gunakan tanggal/jam WIB tersebut, bukan tanggal UTC.";

    const contextObject = {
      waktu_server_wib: `${formatDateTime(new Date())} WIB`,
      zona_waktu: "Asia/Jakarta (WIB, UTC+7)",
      paket: rows.map((row) => ({
        nomor_resi: row.tracking_number,
        status: row.status,
        asal: row.origin,
        tujuan: row.destination,
        estimasi_tiba: row.estimated_delivery
          ? `${formatDate(`${row.estimated_delivery}T00:00:00+07:00`)} (${row.estimated_delivery})`
          : null,
        dibuat_pada: `${formatDateTime(row.created_at)} WIB`,
        diperbarui_pada: `${formatDateTime(row.updated_at)} WIB`,
        milik_pengguna: row.customer_id === user.id,
        event_terbaru: [...(row.tracking_events ?? [])]
          .sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime())
          .slice(0, MAX_EVENTS_PER_SHIPMENT)
          .map((event) => ({
            waktu: `${formatDateTime(event.event_time)} WIB`,
            lokasi: event.location,
            status: event.status,
            deskripsi: event.description,
          })),
      })),
      nomor_resi_tidak_ditemukan: unresolved,
      catatan: note,
    };

    const history = await fetchChatHistory(supabase, user.id);

    const primaryShipmentId =
      explicitRow?.id ?? rows.find((row) => row.customer_id === user.id)?.id ?? null;

    return {
      ok: true,
      contextText: JSON.stringify(contextObject, null, 2),
      history,
      primaryShipmentId,
      trackingNumbers,
      resolvedShipmentIds: rows.map((row) => row.id),
    };
  } catch (error) {
    console.error("buildChatContext error:", error);
    return {
      ok: false,
      reason: "database_error",
      message: "Data pengiriman untuk AI tidak dapat diambil saat ini. Silakan coba lagi.",
    };
  }
}
