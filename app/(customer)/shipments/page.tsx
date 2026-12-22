import type { Metadata } from "next";
import { ArrowRight, PackageOpen, PackageSearch, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { getSearchParam, parsePage } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { DEFAULT_PAGE_SIZE, SHIPMENT_STATUSES, type ShipmentStatus } from "@/lib/constants";
import { buildQueryString, formatDate, formatDateTime, sanitizeSearchTerm } from "@/lib/utils";
import { inputClass, selectClass } from "@/lib/styles";

export const metadata: Metadata = {
  title: "My Shipments",
  description: "Daftar seluruh pengiriman yang tercatat pada akun Anda.",
};

interface ShipmentRow {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  updated_at: string;
}

export default async function MyShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { user, supabase } = await requireCustomer("/shipments");
  const params = await searchParams;

  const q = sanitizeSearchTerm(getSearchParam(params.q) ?? "");
  const rawStatus = getSearchParam(params.status);
  const status = SHIPMENT_STATUSES.includes(rawStatus as ShipmentStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;
  const page = parsePage(params.page);
  const from = (page - 1) * DEFAULT_PAGE_SIZE;

  let query = supabase
    .from("shipments")
    .select("id, tracking_number, origin, destination, status, estimated_delivery, updated_at", {
      count: "exact",
    })
    .eq("customer_id", user.id);

  if (q) {
    query = query.or(`tracking_number.ilike.%${q}%,origin.ilike.%${q}%,destination.ilike.%${q}%`);
  }
  if (status) query = query.eq("status", status);

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + DEFAULT_PAGE_SIZE - 1);

  if (error) {
    console.error("My shipments query error:", error.message);
    throw new Error("Daftar pengiriman tidak dapat dimuat dari database.");
  }

  const shipments = (data ?? []) as ShipmentRow[];
  const total = count ?? 0;
  const totalPages = Math.ceil(total / DEFAULT_PAGE_SIZE);
  const hasFilter = Boolean(q || status);

  if (total > 0 && page > totalPages) {
    redirect(`/shipments${buildQueryString({ q, status, page: totalPages > 1 ? totalPages : undefined })}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer"
        title="My Shipments"
        description="Semua paket yang tercatat atas akun Anda. Pilih paket untuk melihat timeline dan detail pengiriman."
        actions={
          <Link href="/tracking" className={buttonStyles({ variant: "secondary" })}>
            <PackageSearch className="size-4" aria-hidden="true" />
            Lacak resi lain
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line/70 p-4 sm:p-5">
          <form action="/shipments" method="get" className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="shipment-search" className="sr-only">
                Cari pengiriman
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="shipment-search"
                name="q"
                defaultValue={q}
                placeholder="Cari nomor resi, kota asal, atau tujuan…"
                className={`${inputClass} pl-10`}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div>
                <label htmlFor="shipment-status" className="sr-only">
                  Filter status
                </label>
                <select
                  id="shipment-status"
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
                    href="/shipments"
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
              icon={PackageSearch}
              title="Tidak ada paket yang cocok"
              description="Coba gunakan kata kunci lain atau reset filter untuk melihat seluruh pengiriman Anda."
              action={
                <Link href="/shipments" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset filter
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={PackageOpen}
              title="Belum ada pengiriman"
              description="Paket yang tercatat pada akun Anda akan muncul di sini. Anda tetap bisa melacak paket lain menggunakan nomor resi."
              action={
                <Link href="/tracking" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  Lacak dengan nomor resi
                </Link>
              }
            />
          )
        ) : (
          <>
            {/* Tabel desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line/70 bg-neutral-50/70 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th scope="col" className="px-6 py-3.5">Nomor Resi</th>
                    <th scope="col" className="px-4 py-3.5">Rute</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-4 py-3.5">Estimasi Tiba</th>
                    <th scope="col" className="px-4 py-3.5">Diperbarui</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {shipments.map((shipment) => (
                    <tr key={shipment.id} className="transition hover:bg-neutral-50/70">
                      <td className="px-6 py-4">
                        <Link
                          href={`/shipments/${shipment.id}`}
                          className="font-extrabold tracking-tight text-ink underline-offset-4 hover:text-brand-red hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
                        >
                          {shipment.tracking_number}
                        </Link>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700">
                          {shipment.origin}
                          <ArrowRight className="size-3.5 text-neutral-400" aria-hidden="true" />
                          {shipment.destination}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <ShipmentStatusBadge status={shipment.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-neutral-700">
                        {shipment.estimated_delivery
                          ? formatDate(`${shipment.estimated_delivery}T00:00:00+07:00`)
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-neutral-500">
                        {formatDateTime(shipment.updated_at)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/shipments/${shipment.id}`}
                          className={buttonStyles({ variant: "secondary", size: "sm" })}
                        >
                          Detail
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Kartu mobile */}
            <div className="divide-y divide-line/60 md:hidden">
              {shipments.map((shipment) => (
                <Link key={shipment.id} href={`/shipments/${shipment.id}`} className="block p-4 transition active:bg-neutral-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold tracking-tight text-ink">{shipment.tracking_number}</p>
                      <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
                        {shipment.origin}
                        <ArrowRight className="size-3" aria-hidden="true" />
                        {shipment.destination}
                      </p>
                    </div>
                    <ShipmentStatusBadge status={shipment.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-neutral-500">
                    <span>
                      Estimasi:{" "}
                      <span className="font-semibold text-neutral-700">
                        {shipment.estimated_delivery
                          ? formatDate(`${shipment.estimated_delivery}T00:00:00+07:00`)
                          : "—"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-brand-red">
                      Detail <ArrowRight className="size-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              basePath="/shipments"
              params={{ q, status }}
              itemLabel="paket"
            />
          </>
        )}
      </Card>
    </div>
  );
}
