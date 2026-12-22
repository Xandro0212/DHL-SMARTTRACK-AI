import type { Metadata } from "next";
import { ArrowRight, ClipboardList, Clock, MessageSquare, Plus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { ComplaintStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSearchParam } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { COMPLAINT_STATUSES, type ComplaintStatus } from "@/lib/constants";
import { COMPLAINT_CATEGORY_DESCRIPTIONS } from "@/lib/status";
import { buildQueryString, cn, formatDateTime, truncate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "My Complaints",
  description: "Pantau status dan tanggapan Customer Service atas keluhan pengiriman Anda.",
};

interface ComplaintRow {
  id: string;
  category: string;
  description: string;
  status: ComplaintStatus;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
  shipments: { tracking_number: string; origin: string; destination: string } | null;
}

export default async function MyComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { user, supabase } = await requireCustomer("/complaints");
  const params = await searchParams;
  const rawStatus = getSearchParam(params.status);
  const activeStatus = COMPLAINT_STATUSES.includes(rawStatus as ComplaintStatus)
    ? (rawStatus as ComplaintStatus)
    : undefined;

  const { data, error } = await supabase
    .from("complaints")
    .select(
      "id, category, description, status, admin_response, created_at, updated_at, shipments(tracking_number, origin, destination)",
    )
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("My complaints query error:", error.message);
    throw new Error("Daftar keluhan tidak dapat dimuat dari database.");
  }

  const complaints = (data ?? []) as unknown as ComplaintRow[];
  const counts: Record<ComplaintStatus, number> = {
    Open: 0,
    "In Progress": 0,
    Resolved: 0,
    Closed: 0,
  };
  for (const complaint of complaints) {
    if (complaint.status in counts) counts[complaint.status] += 1;
  }

  const filtered = activeStatus ? complaints.filter((item) => item.status === activeStatus) : complaints;

  const tabs: { label: string; value?: ComplaintStatus; count: number }[] = [
    { label: "Semua", count: complaints.length },
    ...COMPLAINT_STATUSES.map((status) => ({ label: status, value: status, count: counts[status] })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer"
        title="My Complaints"
        description="Pantau status laporan Anda dan baca tanggapan Customer Service."
        actions={
          <Link href="/complaints/new" className={buttonStyles({ variant: "primary" })}>
            <Plus className="size-4" aria-hidden="true" />
            Ajukan Keluhan
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2" role="navigation" aria-label="Filter status keluhan">
        {tabs.map((tab) => {
          const active = tab.value === activeStatus;
          const href = `/complaints${buildQueryString({ status: tab.value })}`;
          return (
            <Link
              key={tab.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30",
                active
                  ? "bg-ink text-white shadow-sm"
                  : "border border-line bg-white text-neutral-600 hover:border-neutral-300 hover:text-ink",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                  active ? "bg-white/15 text-white" : "bg-neutral-100 text-neutral-500",
                )}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <Card>
          {complaints.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada keluhan"
              description="Jika ada kendala dengan paket Anda, ajukan keluhan dengan memilih paket dan kategori yang sesuai. Tim Customer Service akan menindaklanjuti laporan Anda."
              action={
                <Link href="/complaints/new" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  <Plus className="size-4" aria-hidden="true" />
                  Ajukan keluhan pertama
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={ClipboardList}
              title={`Tidak ada keluhan berstatus ${activeStatus}`}
              description="Pilih filter lain untuk melihat keluhan Anda dengan status berbeda."
              action={
                <Link href="/complaints" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Tampilkan semua
                </Link>
              }
            />
          )}
        </Card>
      ) : (
        <div className="grid gap-4">
          {filtered.map((complaint) => (
            <Link
              key={complaint.id}
              href={`/complaints/${complaint.id}`}
              className="group block rounded-2xl border border-line/80 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-neutral-300 sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-red">
                      {complaint.category}
                    </span>
                    <span className="text-neutral-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-medium text-neutral-500">
                      {complaint.shipments?.tracking_number ?? "Paket tidak tersedia"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                    {truncate(complaint.description, 180)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" aria-hidden="true" />
                      Diajukan {formatDateTime(complaint.created_at)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare className="size-3.5" aria-hidden="true" />
                      {complaint.admin_response ? "Sudah ada tanggapan" : "Belum ada tanggapan"}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <ComplaintStatusBadge status={complaint.status} />
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-red transition group-hover:gap-2">
                    Lihat detail
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
              <p className="mt-4 border-t border-line/60 pt-3 text-xs leading-relaxed text-neutral-500">
                {COMPLAINT_CATEGORY_DESCRIPTIONS[complaint.category as keyof typeof COMPLAINT_CATEGORY_DESCRIPTIONS] ??
                  "Keluhan pengiriman."}
                {complaint.shipments
                  ? ` Rute ${complaint.shipments.origin} → ${complaint.shipments.destination}.`
                  : ""}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
