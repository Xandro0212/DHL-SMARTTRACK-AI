import type { Metadata } from "next";
import { ArrowRight, Clock, MapPin, Package, RotateCcw, Route, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { getSearchParam, parsePage } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_PAGE_SIZE, SHIPMENT_STATUSES, type ShipmentStatus } from "@/lib/constants";
import { inputClass, selectClass } from "@/lib/styles";
import { buildQueryString, formatDateTime, sanitizeSearchTerm, truncate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Tracking Events",
  description: "Pantau seluruh tracking event terbaru dan buka pengiriman terkait untuk mengelola event.",
};

interface EventRow {
  id: string;
  shipment_id: string;
  location: string;
  status: ShipmentStatus;
  description: string;
  event_time: string;
  shipments: {
    id: string;
    tracking_number: string;
    origin: string;
    destination: string;
  } | null;
}

export default async function AdminTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { supabase } = await requireAdmin("/admin/tracking");
  const params = await searchParams;

  const q = sanitizeSearchTerm(getSearchParam(params.q) ?? "");
  const rawStatus = getSearchParam(params.status);
  const status = SHIPMENT_STATUSES.includes(rawStatus as ShipmentStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;
  const page = parsePage(params.page);
  const from = (page - 1) * ADMIN_PAGE_SIZE;

  let matchedShipmentIds: string[] = [];
  if (q) {
    const { data: matchedShipments } = await supabase
      .from("shipments")
      .select("id")
      .ilike("tracking_number", `%${q}%`)
      .limit(50);
    matchedShipmentIds = (matchedShipments ?? []).map((row) => row.id as string);
  }

  let query = supabase
    .from("tracking_events")
    .select(
      "id, shipment_id, location, status, description, event_time, shipments(id, tracking_number, origin, destination)",
      { count: "exact" },
    );

  if (q) {
    const filters = [`location.ilike.%${q}%`, `description.ilike.%${q}%`];
    if (matchedShipmentIds.length > 0) filters.push(`shipment_id.in.(${matchedShipmentIds.join(",")})`);
    query = query.or(filters.join(","));
  }
  if (status) query = query.eq("status", status);

  const { data, count, error } = await query
    .order("event_time", { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE - 1);

  if (error) {
    console.error("Admin tracking events query error:", error.message);
    throw new Error("Tracking events tidak dapat dimuat dari database.");
  }

  const events = (data ?? []) as unknown as EventRow[];
  const total = count ?? 0;
  const totalPages = Math.ceil(total / ADMIN_PAGE_SIZE);
  const hasFilter = Boolean(q || status);

  if (total > 0 && page > totalPages) {
    redirect(`/admin/tracking${buildQueryString({ q, status, page: totalPages > 1 ? totalPages : undefined })}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin / Customer Service"
        title="Tracking Events"
        description="Pantau event tracking terbaru dari seluruh pengiriman. Tambah, edit, atau hapus event melalui halaman detail pengiriman."
        actions={
          <Link href="/admin/shipments" className={buttonStyles({ variant: "secondary" })}>
            <Package className="size-4" aria-hidden="true" />
            Pilih Pengiriman
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line/70 p-4 sm:p-5">
          <form action="/admin/tracking" method="get" className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="tracking-event-search" className="sr-only">
                Cari tracking event
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="tracking-event-search"
                name="q"
                defaultValue={q}
                placeholder="Cari nomor resi, lokasi, atau deskripsi event…"
                className={`${inputClass} pl-10`}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div>
                <label htmlFor="tracking-event-status" className="sr-only">
                  Filter status event
                </label>
                <select
                  id="tracking-event-status"
                  name="status"
                  defaultValue={status ?? ""}
                  className={`${selectClass} sm:w-[220px]`}
                >
                  <option value="">Semua status</option>
                  {SHIPMENT_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit" className={buttonStyles({ variant: "dark", className: "flex-1 sm:flex-none" })}>
                  Terapkan
                </button>
                {hasFilter ? (
                  <Link
                    href="/admin/tracking"
                    className={buttonStyles({ variant: "secondary", size: "icon" })}
                    aria-label="Reset filter"
                    title="Reset filter"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </div>
          </form>
        </div>

        {events.length === 0 ? (
          hasFilter ? (
            <EmptyState
              icon={Search}
              title="Tidak ada event yang cocok"
              description="Coba kata kunci lain atau reset filter untuk melihat seluruh tracking event."
              action={
                <Link href="/admin/tracking" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset filter
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={Route}
              title="Belum ada tracking event"
              description="Tambahkan pengiriman atau event tracking melalui halaman detail pengiriman."
              action={
                <Link href="/admin/shipments" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  Buka Shipment Management
                </Link>
              }
            />
          )
        ) : (
          <>
            <ul className="divide-y divide-line/60">
              {events.map((event) => (
                <li key={event.id} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-neutral-50/70 sm:flex-row sm:items-start sm:gap-5 sm:px-6">
                  <div className="flex w-full shrink-0 items-center gap-2.5 sm:w-[168px] sm:flex-col sm:items-start sm:gap-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Clock className="size-3.5 text-neutral-400" aria-hidden="true" />
                      {formatDateTime(event.event_time)}
                    </span>
                    <span className="text-[11px] text-neutral-400">WIB</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShipmentStatusBadge status={event.status} />
                      {event.shipments ? (
                        <Link
                          href={`/admin/shipments/${event.shipments.id}`}
                          className="text-sm font-extrabold tracking-tight text-ink underline-offset-4 hover:text-brand-red hover:underline"
                        >
                          {event.shipments.tracking_number}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-neutral-500">Pengiriman tidak tersedia</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
                      {truncate(event.description, 200)}
                    </p>
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-neutral-500">
                      <MapPin className="size-3.5 text-brand-red" aria-hidden="true" />
                      {event.location}
                      {event.shipments ? (
                        <>
                          <span className="mx-1 text-neutral-300" aria-hidden="true">
                            ·
                          </span>
                          {event.shipments.origin} → {event.shipments.destination}
                        </>
                      ) : null}
                    </p>
                  </div>

                  {event.shipments ? (
                    <Link
                      href={`/admin/shipments/${event.shipments.id}`}
                      className={buttonStyles({ variant: "secondary", size: "sm", className: "shrink-0 self-start" })}
                    >
                      Kelola
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              basePath="/admin/tracking"
              params={{ q, status }}
              itemLabel="event"
            />
          </>
        )}
      </Card>
    </div>
  );
}
