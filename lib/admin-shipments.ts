import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShipmentStatus } from "@/lib/constants";

/**
 * Menyelaraskan status shipment dengan status event tracking terbaru
 * (event_time paling akhir). Dipakai setelah event ditambah/diubah/dihapus.
 */
export async function syncShipmentStatus(
  supabase: SupabaseClient,
  shipmentId: string,
): Promise<{ status: ShipmentStatus | null; error: string | null }> {
  const { data: latestEvent, error: eventError } = await supabase
    .from("tracking_events")
    .select("status")
    .eq("shipment_id", shipmentId)
    .order("event_time", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (eventError) {
    return { status: null, error: eventError.message };
  }
  if (!latestEvent) {
    // Tidak ada event tersisa: status shipment dipertahankan.
    return { status: null, error: null };
  }

  const status = latestEvent.status as ShipmentStatus;
  const { error: updateError } = await supabase
    .from("shipments")
    .update({ status })
    .eq("id", shipmentId);

  if (updateError) {
    return { status: null, error: updateError.message };
  }

  return { status, error: null };
}
