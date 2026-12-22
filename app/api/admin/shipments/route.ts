import { apiError, apiSuccess, isUniqueViolation, parsePage, readJsonBody, requireApiAuth } from "@/lib/api";
import { ADMIN_PAGE_SIZE, SHIPMENT_STATUSES, type ShipmentStatus } from "@/lib/constants";
import { sanitizeSearchTerm } from "@/lib/utils";
import { fieldErrors, firstIssueMessage, shipmentInputSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const q = sanitizeSearchTerm(url.searchParams.get("q") ?? "");
  const rawStatus = url.searchParams.get("status");
  const status = SHIPMENT_STATUSES.includes(rawStatus as ShipmentStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;
  const page = parsePage(url.searchParams.get("page") ?? "1");
  const requestedPageSize = Number.parseInt(url.searchParams.get("per_page") ?? String(ADMIN_PAGE_SIZE), 10);
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.min(Math.max(requestedPageSize, 1), 50)
    : ADMIN_PAGE_SIZE;
  const from = (page - 1) * pageSize;

  try {
    let query = auth.supabase
      .from("shipments")
      .select(
        "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at, profiles(full_name, email)",
        { count: "exact" },
      );

    if (q) {
      query = query.or(
        `tracking_number.ilike.%${q}%,origin.ilike.%${q}%,destination.ilike.%${q}%,sender_name.ilike.%${q}%,receiver_name.ilike.%${q}%`,
      );
    }
    if (status) query = query.eq("status", status);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("GET /api/admin/shipments error:", error.message);
      return apiError("Daftar pengiriman tidak dapat diambil.", 500);
    }

    const total = count ?? 0;
    return apiSuccess({
      data: data ?? [],
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/shipments exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  const parsed = shipmentInputSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Data pengiriman tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  const input = parsed.data;

  try {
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

    const { data: created, error: insertError } = await auth.supabase
      .from("shipments")
      .insert({
        tracking_number: input.tracking_number,
        customer_id: input.customer_id,
        sender_name: input.sender_name,
        receiver_name: input.receiver_name,
        origin: input.origin,
        destination: input.destination,
        status: input.status,
        estimated_delivery: input.estimated_delivery,
      })
      .select(
        "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at",
      )
      .single();

    if (insertError || !created) {
      if (isUniqueViolation(insertError)) {
        return apiError("Nomor resi sudah terdaftar. Gunakan nomor resi lain.", 409, {
          fieldErrors: { tracking_number: ["Nomor resi sudah digunakan."] },
        });
      }
      console.error("Shipment insert error:", insertError?.message);
      return apiError("Pengiriman gagal disimpan. Silakan coba lagi.", 500);
    }

    // Buat tracking event awal agar timeline langsung memiliki titik mulai.
    const { error: eventError } = await auth.supabase.from("tracking_events").insert({
      shipment_id: created.id,
      location: input.origin,
      status: input.status,
      description: `Pengiriman dibuat dengan status awal ${input.status} di ${input.origin}.`,
      event_time: new Date().toISOString(),
    });

    if (eventError) {
      console.error("Initial tracking event error:", eventError.message);
      // Rollback shipment agar tidak ada data setengah jadi.
      const { error: rollbackError } = await auth.supabase
        .from("shipments")
        .delete()
        .eq("id", created.id);
      if (rollbackError) {
        console.error("Shipment rollback error:", rollbackError.message);
      }
      return apiError("Pengiriman gagal dibuat karena event tracking awal gagal disimpan.", 500);
    }

    return apiSuccess(
      {
        message: "Pengiriman berhasil dibuat beserta tracking event awal.",
        data: created,
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/admin/shipments exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
