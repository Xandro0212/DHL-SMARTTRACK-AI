import type { SupabaseClient } from "@supabase/supabase-js";
import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { syncShipmentStatus } from "@/lib/admin-shipments";
import { isUuid } from "@/lib/utils";
import { fieldErrors, firstIssueMessage, trackingEventSchema } from "@/lib/validations";

async function findEventShipmentId(
  supabase: SupabaseClient,
  eventId: string,
): Promise<{ shipmentId: string | null; error: string | null }> {
  const { data, error } = await supabase
    .from("tracking_events")
    .select("id, shipment_id")
    .eq("id", eventId)
    .maybeSingle();

  if (error) return { shipmentId: null, error: error.message };
  return { shipmentId: (data?.shipment_id as string | undefined) ?? null, error: null };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID event tidak valid.", 400);

  const body = await readJsonBody(request);
  const parsed = trackingEventSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data event tracking tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }
  const input = parsed.data;

  try {
    const found = await findEventShipmentId(auth.supabase, id);
    if (found.error) {
      console.error("Event lookup error:", found.error);
      return apiError("Event tracking tidak dapat diverifikasi saat ini.", 500);
    }
    if (!found.shipmentId) return apiError("Event tracking tidak ditemukan.", 404);

    const { data: updated, error: updateError } = await auth.supabase
      .from("tracking_events")
      .update({
        location: input.location,
        status: input.status,
        description: input.description,
        event_time: new Date(input.event_time).toISOString(),
      })
      .eq("id", id)
      .select("id, shipment_id, location, status, description, event_time, created_at")
      .single();

    if (updateError || !updated) {
      console.error("Tracking event update error:", updateError?.message);
      return apiError("Tracking event gagal diperbarui. Silakan coba lagi.", 500);
    }

    const sync = await syncShipmentStatus(auth.supabase, found.shipmentId);
    if (sync.error) console.error("Sync shipment status error:", sync.error);

    return apiSuccess({
      message: sync.error
        ? "Event tracking diperbarui, tetapi status pengiriman gagal disinkronkan."
        : "Tracking event berhasil diperbarui. Status pengiriman mengikuti event terbaru.",
      data: updated,
      shipmentStatus: sync.status,
      warning: sync.error ? "Status pengiriman gagal disinkronkan." : null,
    });
  } catch (error) {
    console.error("PATCH /api/admin/events/[id] exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID event tidak valid.", 400);

  try {
    const found = await findEventShipmentId(auth.supabase, id);
    if (found.error) {
      console.error("Event lookup error:", found.error);
      return apiError("Event tracking tidak dapat diverifikasi saat ini.", 500);
    }
    if (!found.shipmentId) return apiError("Event tracking tidak ditemukan.", 404);

    const { data: deleted, error: deleteError } = await auth.supabase
      .from("tracking_events")
      .delete()
      .eq("id", id)
      .select("id");

    if (deleteError) {
      console.error("Tracking event delete error:", deleteError.message);
      return apiError("Tracking event gagal dihapus. Silakan coba lagi.", 500);
    }
    if (!deleted || deleted.length === 0) {
      return apiError("Event tracking tidak ditemukan atau tidak dapat dihapus.", 404);
    }

    const sync = await syncShipmentStatus(auth.supabase, found.shipmentId);
    if (sync.error) console.error("Sync shipment status error:", sync.error);

    return apiSuccess({
      message: sync.error
        ? "Event tracking dihapus, tetapi status pengiriman gagal disinkronkan."
        : "Tracking event berhasil dihapus. Status pengiriman mengikuti event terbaru yang tersisa.",
      deleted: true,
      shipmentStatus: sync.status,
      warning: sync.error ? "Status pengiriman gagal disinkronkan." : null,
    });
  } catch (error) {
    console.error("DELETE /api/admin/events/[id] exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
