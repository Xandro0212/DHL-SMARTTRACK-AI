import type { Metadata } from "next";
import { ArrowRight, Package, Plus, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteShipmentButton } from "@/components/admin/DeleteShipmentButton";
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
import { buildQueryString, formatDate, formatDateTime, sanitizeSearchTerm } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Shipment Management",
  description: "Kelola data pengiriman: cari, filter, tambah, ubah, dan hapus dengan validasi relasi.",
};

interface ShipmentRow {
  id: string;
  tracking_number: string;
  sender_name: string;
  receiver_name: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
}

export default async function AdminShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { supabase } = await requireAdmin("/admin/shipments");
  const params = await searchParams;

  const q = sanitizeSearchTerm(getSearchParam(params.q) ?? "");
  const rawStatus = getSearchParam(params.status);
  const status = SHIPMENT_STATUSES.includes(rawStatus as ShipmentStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;
  const page = parsePage(params.page);
  const from = (page - 1) * ADMIN_PAGE_SIZE;

  let query = supabase
    .from("shipments")
    .select(
      "id, tracking_number, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, profiles(full_name, email)",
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
    .range(from, from + ADMIN_PAGE_SIZE - 1);

  if (error) {
    console.error("Admin shipments query error:", error.message);
    throw new Error("Daftar pengiriman tidak dapat dimuat dari database.");
  }

  const shipments = (data ?? []) as unknown as ShipmentRow[];
  const total = count ?? 0;
  const totalPages = Math.ceil(total / ADMIN_PAGE_SIZE);
  const hasFilter = Boolean(q || status);

  if (total > 0 && page > totalPages) {
    redirect(
      `/admin/shipments${buildQueryString({ q, status, page: totalPages > 1 ? totalPages : undefined })}`,
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin / Customer Service"
        title="Shipment Management"
        description="Kelola seluruh data pengiriman pelanggan. Perubahan status otomatis tercatat sebagai tracking event."
        actions={
          <Link href="/admin/shipments/new" className={buttonStyles({ variant: "primary" })}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah Pengiriman
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line/70 p-4 sm:p-5">
          <form action="/admin/shipments" method="get" className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="admin-shipment-search" className="sr-only">
                Cari pengiriman
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="admin-shipment-search"
                name="q"
                defaultValue={q}
                placeholder="Cari resi, pengirim, penerima, kota asal, atau tujuan…"
                className={`${inputClass} pl-10`}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div>
                <label htmlFor="admin-shipment-status" className="sr-only">
                  Filter status
                </label>
                <select
                  id="admin-shipment-status"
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
                    href="/admin/shipments"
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

        {shipments.length === 0 ? (
          hasFilter ? (
            <EmptyState
              icon={Search}
              title="Tidak ada pengiriman yang cocok"
              description="Coba kata kunci atau filter status lain untuk menemukan data pengiriman."
              action={
                <Link href="/admin/shipments" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset filter
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={Package}
              title="Belum ada data pengiriman"
              description="Mulai dengan menambahkan pengiriman baru. Tracking event awal akan dibuat otomatis."
              action={
                <Link href="/admin/shipments/new" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  <Plus className="size-4" aria-hidden="true" />
                  Tambah Pengiriman
                </Link>
              }
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1020px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line/70 bg-neutral-50/70 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th scope="col" className="px-6 py-3.5">Nomor Resi</th>
                    <th scope="col" className="px-4 py-3.5">Pelanggan</th>
                    <th scope="col" className="px-4 py-3.5">Rute</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-4 py-3.5">Estimasi Tiba</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {shipments.map((shipment) => (
                    <tr key={shipment.id} className="align-top transition hover:bg-neutral-50/70">
                      <td className="px-6 py-4">
                        <Link
                          href={`/admin/shipments/${shipment.id}`}
                          className="font-extrabold tracking-tight text-ink underline-offset-4 hover:text-brand-red hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
                        >
                          {shipment.tracking_number}
                        </Link>
                        <p className="mt-0.5 text-xs text-neutral-400">
                          Dibuat {formatDateTime(shipment.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-ink">{shipment.profiles?.full_name ?? "—"}</p>
                        <p className="text-xs text-neutral-500">{shipment.profiles?.email ?? "—"}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-neutral-700">
                          {shipment.origin}
                          <ArrowRight className="size-3.5 text-neutral-400" aria-hidden="true" />
                          {shipment.destination}
                        </p>
                        <p className="mt-0.5 max-w-[200px] truncate text-xs text-neutral-500">
                          {shipment.sender_name} → {shipment.receiver_name}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <ShipmentStatusBadge status={shipment.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-neutral-700">
                        {shipment.estimated_delivery
                          ? formatDate(`${shipment.estimated_delivery}T00:00:00+07:00`)
                          : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/shipments/${shipment.id}`}
                            className={buttonStyles({ variant: "secondary", size: "sm" })}
                          >
                            Kelola
                            <ArrowRight className="size-3.5" aria-hidden="true" />
                          </Link>
                          <DeleteShipmentButton
                            shipmentId={shipment.id}
                            trackingNumber={shipment.tracking_number}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              basePath="/admin/shipments"
              params={{ q, status }}
              itemLabel="pengiriman"
            />
          </>
        )}
      </Card>
    </div>
  );
}
