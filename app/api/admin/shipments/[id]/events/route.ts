import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { syncShipmentStatus } from "@/lib/admin-shipments";
import { isUuid } from "@/lib/utils";
import { fieldErrors, firstIssueMessage, trackingEventSchema } from "@/lib/validations";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID pengiriman tidak valid.", 400);

  const body = await readJsonBody(request);
  const parsed = trackingEventSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data event tracking tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const input = parsed.data;

  try {
    const { data: shipment, error: shipmentError } = await auth.supabase
      .from("shipments")
      .select("id, tracking_number")
      .eq("id", id)
      .maybeSingle();

    if (shipmentError) {
      console.error("Event shipment lookup error:", shipmentError.message);
      return apiError("Pengiriman tidak dapat diverifikasi saat ini.", 500);
    }
    if (!shipment) return apiError("Pengiriman tidak ditemukan.", 404);

    const { data: created, error: insertError } = await auth.supabase
      .from("tracking_events")
      .insert({
        shipment_id: id,
        location: input.location,
        status: input.status,
        description: input.description,
        event_time: new Date(input.event_time).toISOString(),
      })
      .select("id, shipment_id, location, status, description, event_time, created_at")
      .single();

    if (insertError || !created) {
      console.error("Tracking event insert error:", insertError?.message);
      return apiError("Tracking event gagal disimpan. Silakan coba lagi.", 500);
    }

    const sync = await syncShipmentStatus(auth.supabase, id);
    if (sync.error) {
      console.error("Sync shipment status error:", sync.error);
    }

    return apiSuccess(
      {
        message: sync.error
          ? "Event tracking tersimpan, tetapi status pengiriman gagal disinkronkan. Periksa kembali status pengiriman."
          : "Tracking event berhasil ditambahkan. Status pengiriman mengikuti event terbaru.",
        data: created,
        shipmentStatus: sync.status,
        warning: sync.error ? "Status pengiriman gagal disinkronkan." : null,
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/admin/shipments/[id]/events exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
