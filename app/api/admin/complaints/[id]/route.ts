import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { isUuid } from "@/lib/utils";
import { complaintUpdateSchema, fieldErrors, firstIssueMessage } from "@/lib/validations";

const COMPLAINT_DETAIL_SELECT =
  "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at, shipments(id, tracking_number, status, origin, destination, estimated_delivery), profiles(full_name, email)";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isUuid(id)) return apiError("ID keluhan tidak valid.", 400);

  try {
    const { data, error } = await auth.supabase
      .from("complaints")
      .select(COMPLAINT_DETAIL_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("GET /api/admin/complaints/[id] error:", error.message);
      return apiError("Detail keluhan tidak dapat diambil.", 500);
    }
    if (!data) return apiError("Keluhan tidak ditemukan.", 404);

    return apiSuccess({ data });
  } catch (error) {
    console.error("GET /api/admin/complaints/[id] exception:", error);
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
  if (!isUuid(id)) return apiError("ID keluhan tidak valid.", 400);

  const body = await readJsonBody(request);
  const parsed = complaintUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data keluhan tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const { status } = parsed.data;
  const responseText = parsed.data.admin_response?.trim() ? parsed.data.admin_response.trim() : null;

  if ((status === "Resolved" || status === "Closed") && (!responseText || responseText.length < 5)) {
    return apiError(
      "Tanggapan kepada pelanggan wajib diisi (minimal 5 karakter) sebelum keluhan diselesaikan atau ditutup.",
      422,
      {
        fieldErrors: {
          admin_response: ["Tanggapan wajib diisi untuk status Resolved atau Closed."],
        },
      },
    );
  }

  try {
    const { data: existing, error: existingError } = await auth.supabase
      .from("complaints")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();

    if (existingError) {
      console.error("Complaint lookup error:", existingError.message);
      return apiError("Keluhan tidak dapat diverifikasi saat ini.", 500);
    }
    if (!existing) return apiError("Keluhan tidak ditemukan.", 404);

    const { data: updated, error: updateError } = await auth.supabase
      .from("complaints")
      .update({ status, admin_response: responseText })
      .eq("id", id)
      .select(
        "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at",
      )
      .single();

    if (updateError || !updated) {
      console.error("Complaint update error:", updateError?.message);
      return apiError("Keluhan gagal diperbarui. Silakan coba lagi.", 500);
    }

    return apiSuccess({
      message:
        existing.status === status
          ? "Tanggapan keluhan berhasil disimpan."
          : `Status keluhan berhasil diubah menjadi ${status}.`,
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/complaints/[id] exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
