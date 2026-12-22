import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ACTIVE_COMPLAINT_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  IN_TRANSIT_SHIPMENT_STATUSES,
  PENDING_SHIPMENT_STATUSES,
  RESOLVED_COMPLAINT_STATUSES,
  SHIPMENT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
  type ShipmentStatus,
} from "@/lib/constants";
import { JAKARTA_TIME_ZONE } from "@/lib/utils";
import type { AnalyticsData } from "@/types";

function jakartaYearMonth(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: JAKARTA_TIME_ZONE,
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value ?? "1970");
  const month = Number(parts.find((part) => part.type === "month")?.value ?? "1");
  return { year, month };
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/**
 * Menghitung seluruh statistik dashboard dari data nyata di Supabase.
 * Query hanya mengambil kolom sempit (status, kategori, created_at) sehingga
 * tetap ringan untuk skala prototype.
 */
export async function getAdminAnalytics(supabase: SupabaseClient): Promise<AnalyticsData> {
  const [shipmentsResult, complaintsResult] = await Promise.all([
    supabase.from("shipments").select("status, created_at").order("created_at", { ascending: true }),
    supabase.from("complaints").select("status, category"),
  ]);

  if (shipmentsResult.error || complaintsResult.error) {
    console.error("Admin analytics query error:", shipmentsResult.error ?? complaintsResult.error);
    throw new Error("Statistik tidak dapat dihitung dari database.");
  }

  const shipments = (shipmentsResult.data ?? []) as { status: ShipmentStatus; created_at: string }[];
  const complaints = (complaintsResult.data ?? []) as {
    status: ComplaintStatus;
    category: ComplaintCategory;
  }[];

  const shipmentsByStatus = Object.fromEntries(
    SHIPMENT_STATUSES.map((status) => [status, 0]),
  ) as Record<ShipmentStatus, number>;
  for (const row of shipments) {
    if (row.status in shipmentsByStatus) shipmentsByStatus[row.status] += 1;
  }

  const complaintsByStatus = Object.fromEntries(
    COMPLAINT_STATUSES.map((status) => [status, 0]),
  ) as Record<ComplaintStatus, number>;
  const complaintsByCategory = Object.fromEntries(
    COMPLAINT_CATEGORIES.map((category) => [category, 0]),
  ) as Record<ComplaintCategory, number>;
  for (const row of complaints) {
    if (row.status in complaintsByStatus) complaintsByStatus[row.status] += 1;
    if (row.category in complaintsByCategory) complaintsByCategory[row.category] += 1;
  }

  // Enam bulan terakhir berdasarkan kalender Asia/Jakarta.
  const now = new Date();
  const current = jakartaYearMonth(now);
  const buckets: { key: string; label: string; count: number }[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const totalMonths = current.year * 12 + (current.month - 1) - offset;
    const year = Math.floor(totalMonths / 12);
    const month = (totalMonths % 12) + 1;
    buckets.push({ key: monthKey(year, month), label: monthLabel(year, month), count: 0 });
  }
  const bucketByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const row of shipments) {
    const created = new Date(row.created_at);
    if (Number.isNaN(created.getTime())) continue;
    const { year, month } = jakartaYearMonth(created);
    const bucket = bucketByKey.get(monthKey(year, month));
    if (bucket) bucket.count += 1;
  }

  const sumStatuses = (statuses: readonly ShipmentStatus[]) =>
    statuses.reduce((total, status) => total + shipmentsByStatus[status], 0);

  return {
    totals: {
      shipments: shipments.length,
      delivered: shipmentsByStatus.Delivered,
      in_transit: sumStatuses(IN_TRANSIT_SHIPMENT_STATUSES),
      pending: sumStatuses(PENDING_SHIPMENT_STATUSES),
      exceptions: shipmentsByStatus["Delivery Exception"],
      complaints: complaints.length,
      active_complaints: complaints
        .filter((row) => (ACTIVE_COMPLAINT_STATUSES as readonly string[]).includes(row.status))
        .length,
      resolved_complaints: complaints
        .filter((row) => (RESOLVED_COMPLAINT_STATUSES as readonly string[]).includes(row.status))
        .length,
    },
    shipments_by_status: shipmentsByStatus,
    complaints_by_status: complaintsByStatus,
    complaints_by_category: complaintsByCategory,
    monthly_shipments: buckets.map(({ label, count }) => ({
      month: label,
      label,
      count,
    })),
    generated_at: new Date().toISOString(),
  };
}
