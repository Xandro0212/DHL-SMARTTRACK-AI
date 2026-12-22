import { NextResponse } from "next/server";
import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { ACTIVE_COMPLAINT_STATUSES } from "@/lib/constants";
import { complaintCreateSchema, fieldErrors, firstIssueMessage } from "@/lib/validations";

export async function GET() {
  const auth = await requireApiAuth(["customer", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    let query = auth.supabase
      .from("complaints")
      .select(
        "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at, shipments(tracking_number, origin, destination, status)",
      )
      .order("created_at", { ascending: false });

    if (auth.user.role !== "admin") {
      query = query.eq("customer_id", auth.user.id);
    }

    const { data, error } = await query;
    if (error) {
      console.error("GET /api/complaints error:", error.message);
      return apiError("Daftar keluhan tidak dapat diambil.", 500);
    }

    return apiSuccess({ data: data ?? [] });
  } catch (error) {
    console.error("GET /api/complaints exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["customer"]);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  const parsed = complaintCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data keluhan tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const { shipment_id, category, description } = parsed.data;

  try {
    // Pastikan paket ada dan benar-benar milik customer yang login.
    const { data: shipment, error: shipmentError } = await auth.supabase
      .from("shipments")
      .select("id, tracking_number, customer_id")
      .eq("id", shipment_id)
      .eq("customer_id", auth.user.id)
      .maybeSingle();

    if (shipmentError) {
      console.error("Complaint shipment lookup error:", shipmentError.message);
      return apiError("Paket tidak dapat diverifikasi saat ini.", 500);
    }
    if (!shipment) {
      return apiError("Paket tidak ditemukan atau bukan milik akun Anda.", 404);
    }

    // Cegah duplikasi keluhan aktif dengan kategori yang sama untuk paket yang sama.
    const { data: existing } = await auth.supabase
      .from("complaints")
      .select("id, status")
      .eq("customer_id", auth.user.id)
      .eq("shipment_id", shipment_id)
      .eq("category", category)
      .in("status", [...ACTIVE_COMPLAINT_STATUSES])
      .limit(1)
      .maybeSingle();

    if (existing) {
      return apiError(
        "Keluhan dengan kategori yang sama untuk paket ini masih diproses. Silakan pantau keluhan tersebut di halaman My Complaints.",
        409,
        { code: "DUPLICATE_COMPLAINT", complaintId: existing.id },
      );
    }

    const { data: created, error: insertError } = await auth.supabase
      .from("complaints")
      .insert({
        customer_id: auth.user.id,
        shipment_id,
        category,
        description,
        status: "Open",
      })
      .select("id, status")
      .single();

    if (insertError || !created) {
      console.error("Complaint insert error:", insertError?.message);
      return apiError("Keluhan gagal disimpan. Silakan coba lagi.", 500);
    }

    return NextResponse.json(
      {
        message: "Keluhan berhasil dikirim dan akan ditinjau oleh Customer Service.",
        data: created,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/complaints exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
