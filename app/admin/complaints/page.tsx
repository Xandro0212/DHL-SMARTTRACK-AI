import type { Metadata } from "next";
import { ArrowRight, ClipboardList, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ComplaintStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { getSearchParam, parsePage } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import {
  ADMIN_PAGE_SIZE,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
} from "@/lib/constants";
import { inputClass, selectClass } from "@/lib/styles";
import { buildQueryString, formatDateTime, sanitizeSearchTerm, truncate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Complaint Management",
  description: "Lihat, filter, dan tanggapi keluhan pelanggan.",
};

interface ComplaintRow {
  id: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
  shipments: { tracking_number: string; origin: string; destination: string } | null;
  profiles: { full_name: string; email: string } | null;
}

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; page?: string }>;
}) {
  const { supabase } = await requireAdmin("/admin/complaints");
  const params = await searchParams;

  const q = sanitizeSearchTerm(getSearchParam(params.q) ?? "");
  const rawCategory = getSearchParam(params.category);
  const rawStatus = getSearchParam(params.status);
  const category = COMPLAINT_CATEGORIES.includes(rawCategory as ComplaintCategory)
    ? (rawCategory as ComplaintCategory)
    : undefined;
  const status = COMPLAINT_STATUSES.includes(rawStatus as ComplaintStatus)
    ? (rawStatus as ComplaintStatus)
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
    .from("complaints")
    .select(
      "id, category, description, status, admin_response, created_at, updated_at, shipments(tracking_number, origin, destination), profiles(full_name, email)",
      { count: "exact" },
    );

  if (q) {
    const filters = [`description.ilike.%${q}%`, `admin_response.ilike.%${q}%`];
    if (matchedShipmentIds.length > 0) filters.push(`shipment_id.in.(${matchedShipmentIds.join(",")})`);
    query = query.or(filters.join(","));
  }
  if (category) query = query.eq("category", category);
  if (status) query = query.eq("status", status);

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE - 1);

  if (error) {
    console.error("Admin complaints query error:", error.message);
    throw new Error("Daftar keluhan tidak dapat dimuat dari database.");
  }

  const complaints = (data ?? []) as unknown as ComplaintRow[];
  const total = count ?? 0;
  const totalPages = Math.ceil(total / ADMIN_PAGE_SIZE);
  const hasFilter = Boolean(q || category || status);

  if (total > 0 && page > totalPages) {
    redirect(
      `/admin/complaints${buildQueryString({ q, category, status, page: totalPages > 1 ? totalPages : undefined })}`,
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin / Customer Service"
        title="Complaint Management"
        description="Tinjau keluhan pelanggan, perbarui status penanganan, dan berikan tanggapan yang tercatat di sistem."
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line/70 p-4 sm:p-5">
          <form
            action="/admin/complaints"
            method="get"
            className="flex flex-col gap-3 xl:flex-row xl:items-center"
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="admin-complaint-search" className="sr-only">
                Cari keluhan
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="admin-complaint-search"
                name="q"
                defaultValue={q}
                placeholder="Cari nomor resi, deskripsi, atau tanggapan…"
                className={`${inputClass} pl-10`}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[200px_190px_auto]">
              <div>
                <label htmlFor="admin-complaint-category" className="sr-only">
                  Filter kategori
                </label>
                <select
                  id="admin-complaint-category"
                  name="category"
                  defaultValue={category ?? ""}
                  className={selectClass}
                >
                  <option value="">Semua kategori</option>
                  {COMPLAINT_CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="admin-complaint-status" className="sr-only">
                  Filter status
                </label>
                <select
                  id="admin-complaint-status"
                  name="status"
                  defaultValue={status ?? ""}
                  className={selectClass}
                >
                  <option value="">Semua status</option>
                  {COMPLAINT_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit" className={buttonStyles({ variant: "dark", className: "flex-1" })}>
                  Terapkan
                </button>
                {hasFilter ? (
                  <Link
                    href="/admin/complaints"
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

        {complaints.length === 0 ? (
          hasFilter ? (
            <EmptyState
              icon={Search}
              title="Tidak ada keluhan yang cocok"
              description="Coba kata kunci, kategori, atau status lain untuk menemukan keluhan yang dimaksud."
              action={
                <Link href="/admin/complaints" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset filter
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada keluhan"
              description="Keluhan yang dikirim pelanggan melalui dashboard akan tampil di sini untuk ditindaklanjuti."
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line/70 bg-neutral-50/70 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th scope="col" className="px-6 py-3.5">Pelanggan</th>
                    <th scope="col" className="px-4 py-3.5">Keluhan</th>
                    <th scope="col" className="px-4 py-3.5">Paket</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-4 py-3.5">Diajukan</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {complaints.map((complaint) => (
                    <tr key={complaint.id} className="align-top transition hover:bg-neutral-50/70">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-ink">{complaint.profiles?.full_name ?? "—"}</p>
                        <p className="text-xs text-neutral-500">{complaint.profiles?.email ?? "—"}</p>
                      </td>
                      <td className="max-w-[320px] px-4 py-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-red">
                          {complaint.category}
                        </p>
                        <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">
                          {truncate(complaint.description, 110)}
                        </p>
                        <p className="mt-1 text-[11px] text-neutral-400">
                          {complaint.admin_response ? "Sudah ditanggapi" : "Belum ditanggapi"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {complaint.shipments ? (
                          <>
                            <p className="font-bold tracking-tight text-ink">
                              {complaint.shipments.tracking_number}
                            </p>
                            <p className="mt-0.5 whitespace-nowrap text-xs text-neutral-500">
                              {complaint.shipments.origin} → {complaint.shipments.destination}
                            </p>
                          </>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <ComplaintStatusBadge status={complaint.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-neutral-500">
                        {formatDateTime(complaint.created_at)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/admin/complaints/${complaint.id}`}
                          className={buttonStyles({ variant: "secondary", size: "sm" })}
                        >
                          Tanggapi
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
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
              basePath="/admin/complaints"
              params={{ q, category, status }}
              itemLabel="keluhan"
            />
          </>
        )}
      </Card>
    </div>
  );
}
