import { apiError, apiSuccess, parsePage, requireApiAuth } from "@/lib/api";
import {
  ADMIN_PAGE_SIZE,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
} from "@/lib/constants";
import { sanitizeSearchTerm } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const q = sanitizeSearchTerm(url.searchParams.get("q") ?? "");
  const rawCategory = url.searchParams.get("category");
  const rawStatus = url.searchParams.get("status");
  const category = COMPLAINT_CATEGORIES.includes(rawCategory as ComplaintCategory)
    ? (rawCategory as ComplaintCategory)
    : undefined;
  const status = COMPLAINT_STATUSES.includes(rawStatus as ComplaintStatus)
    ? (rawStatus as ComplaintStatus)
    : undefined;
  const page = parsePage(url.searchParams.get("page") ?? "1");
  const pageSize = ADMIN_PAGE_SIZE;
  const from = (page - 1) * pageSize;

  try {
    let shipmentIds: string[] = [];
    if (q) {
      const { data: matchedShipments } = await auth.supabase
        .from("shipments")
        .select("id")
        .ilike("tracking_number", `%${q}%`)
        .limit(50);
      shipmentIds = (matchedShipments ?? []).map((row) => row.id as string);
    }

    let query = auth.supabase
      .from("complaints")
      .select(
        "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at, shipments(tracking_number, status, origin, destination), profiles(full_name, email)",
        { count: "exact" },
      );

    if (q) {
      const filters = [`description.ilike.%${q}%`, `admin_response.ilike.%${q}%`];
      if (shipmentIds.length > 0) filters.push(`shipment_id.in.(${shipmentIds.join(",")})`);
      query = query.or(filters.join(","));
    }
    if (category) query = query.eq("category", category);
    if (status) query = query.eq("status", status);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("GET /api/admin/complaints error:", error.message);
      return apiError("Daftar keluhan tidak dapat diambil.", 500);
    }

    const total = count ?? 0;
    return apiSuccess({
      data: data ?? [],
      meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    console.error("GET /api/admin/complaints exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
