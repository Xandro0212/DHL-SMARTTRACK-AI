import { apiError, apiSuccess, isForeignKeyViolation, isUniqueViolation, readJsonBody, requireApiAuth } from "@/lib/api";
import { shipmentUpdateSchema, fieldErrors, firstIssueMessage } from "@/lib/validations";
import { isUuid } from "@/lib/utils";

const SHIPMENT_DETAIL_SELECT =
  "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at, profiles(full_name, email), tracking_events(id, shipment_id, location, status, description, event_time, created_at)";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID pengiriman tidak valid.", 400);

  try {
    const { data, error } = await auth.supabase
      .from("shipments")
      .select(SHIPMENT_DETAIL_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("GET /api/admin/shipments/[id] error:", error.message);
      return apiError("Detail pengiriman tidak dapat diambil.", 500);
    }
    if (!data) return apiError("Pengiriman tidak ditemukan.", 404);

    return apiSuccess({ data });
  } catch (error) {
    console.error("GET /api/admin/shipments/[id] exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID pengiriman tidak valid.", 400);

  const body = await readJsonBody(request);
  const parsed = shipmentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data pengiriman tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }
  const input = parsed.data;

  try {
    const { data: existing, error: existingError } = await auth.supabase
      .from("shipments")
      .select("id, status, tracking_number")
      .eq("id", id)
      .maybeSingle();

    if (existingError) {
      console.error("Shipment lookup error:", existingError.message);
      return apiError("Pengiriman tidak dapat diverifikasi saat ini.", 500);
    }
    if (!existing) return apiError("Pengiriman tidak ditemukan.", 404);

    const { data: customer, error: customerError } = await auth.supabase
      .from("profiles")
      .select("id, role")
      .eq("id", input.customer_id)
      .maybeSingle();

    if (customerError) {
      console.error("Shipment customer lookup error:", customerError.message);
      return apiError("Pelanggan tidak dapat diverifikasi saat ini.", 500);
    }
    if (!customer || customer.role !== "customer") {
      return apiError("Pelanggan tidak ditemukan atau bukan akun customer.", 422, {
        fieldErrors: { customer_id: ["Pilih akun customer yang valid."] },
      });
    }

    const { data: updated, error: updateError } = await auth.supabase
      .from("shipments")
      .update({
        tracking_number: input.tracking_number,
        customer_id: input.customer_id,
        sender_name: input.sender_name,
        receiver_name: input.receiver_name,
        origin: input.origin,
        destination: input.destination,
        status: input.status,
        estimated_delivery: input.estimated_delivery,
      })
      .eq("id", id)
      .select(
        "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at",
      )
      .single();

    if (updateError || !updated) {
      if (isUniqueViolation(updateError)) {
        return apiError("Nomor resi sudah dipakai pengiriman lain.", 409, {
          fieldErrors: { tracking_number: ["Nomor resi sudah digunakan."] },
        });
      }
      console.error("Shipment update error:", updateError?.message);
      return apiError("Pengiriman gagal diperbarui. Silakan coba lagi.", 500);
    }

    // Bila status berubah, catat tracking event otomatis agar timeline konsisten.
    let statusEventWarning: string | null = null;
    if (existing.status !== input.status) {
      const { error: eventError } = await auth.supabase.from("tracking_events").insert({
        shipment_id: id,
        location: input.destination,
        status: input.status,
        description: `Status pengiriman diperbarui menjadi ${input.status} di ${input.destination}.`,
        event_time: new Date().toISOString(),
      });
      if (eventError) {
        console.error("Auto status event error:", eventError.message);
        statusEventWarning =
          "Status pengiriman tersimpan, tetapi tracking event otomatis gagal dibuat. Tambahkan event secara manual.";
      }
    }

    return apiSuccess({
      message: statusEventWarning ?? "Pengiriman berhasil diperbarui.",
      data: updated,
      warning: statusEventWarning,
    });
  } catch (error) {
    console.error("PATCH /api/admin/shipments/[id] exception:", error);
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
  if (!isUuid(id)) return apiError("ID pengiriman tidak valid.", 400);

  try {
    const { data: existing, error: existingError } = await auth.supabase
      .from("shipments")
      .select("id, tracking_number")
      .eq("id", id)
      .maybeSingle();

    if (existingError) {
      console.error("Shipment lookup error:", existingError.message);
      return apiError("Pengiriman tidak dapat diverifikasi saat ini.", 500);
    }
    if (!existing) return apiError("Pengiriman tidak ditemukan.", 404);

    // Validasi relasi: pengiriman yang masih memiliki keluhan tidak boleh dihapus.
    const { count: complaintCount, error: complaintError } = await auth.supabase
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("shipment_id", id);

    if (complaintError) {
      console.error("Shipment complaint count error:", complaintError.message);
      return apiError("Relasi keluhan tidak dapat diperiksa saat ini.", 500);
    }

    if ((complaintCount ?? 0) > 0) {
      return apiError(
        `Pengiriman ${existing.tracking_number} tidak dapat dihapus karena masih memiliki ${complaintCount} keluhan terkait. Hapus atau selesaikan relasi keluhan tersebut terlebih dahulu.`,
        409,
        { code: "HAS_COMPLAINTS", complaintCount },
      );
    }

    const { data: deleted, error: deleteError } = await auth.supabase
      .from("shipments")
      .delete()
      .eq("id", id)
      .select("id");

    if (deleteError) {
      if (isForeignKeyViolation(deleteError)) {
        return apiError("Pengiriman tidak dapat dihapus karena masih direferensikan data lain.", 409, {
          code: "HAS_RELATIONS",
        });
      }
      console.error("Shipment delete error:", deleteError.message);
      return apiError("Pengiriman gagal dihapus. Silakan coba lagi.", 500);
    }

    if (!deleted || deleted.length === 0) {
      return apiError("Pengiriman tidak ditemukan atau tidak dapat dihapus.", 404);
    }

    return apiSuccess({
      message: `Pengiriman ${existing.tracking_number} beserta tracking event-nya berhasil dihapus.`,
      deleted: true,
    });
  } catch (error) {
    console.error("DELETE /api/admin/shipments/[id] exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
