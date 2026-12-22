import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComplaintResponseForm } from "@/components/admin/ComplaintResponseForm";
import { ComplaintStatusBadge, ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { COMPLAINT_CATEGORY_DESCRIPTIONS } from "@/lib/status";
import { formatDate, formatDateTime, initials, isUuid } from "@/lib/utils";
import type { ComplaintWithRelations } from "@/types";

export const metadata: Metadata = {
  title: "Detail Keluhan",
  description: "Baca laporan pelanggan, perbarui status, dan berikan tanggapan.",
};

export default async function AdminComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireAdmin(`/admin/complaints/${id}`);

  const { data, error } = await supabase
    .from("complaints")
    .select(
      "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at, shipments(id, tracking_number, status, origin, destination, estimated_delivery), profiles(full_name, email)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Admin complaint detail query error:", error.message);
    throw new Error("Detail keluhan tidak dapat dimuat dari database.");
  }
  if (!data) notFound();

  const complaint = data as unknown as ComplaintWithRelations;
  const customerName = complaint.profiles?.full_name ?? "Pelanggan";
  const customerEmail = complaint.profiles?.email ?? "—";
  const categoryDescription =
    COMPLAINT_CATEGORY_DESCRIPTIONS[
      complaint.category as keyof typeof COMPLAINT_CATEGORY_DESCRIPTIONS
    ] ?? "Keluhan pengiriman.";

  return (
    <div className="space-y-5">
      <Link
        href="/admin/complaints"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke Complaint Management
      </Link>

      <PageHeader
        eyebrow="Detail Keluhan"
        title={complaint.category}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ComplaintStatusBadge status={complaint.status} />
            <span>Diajukan oleh {customerName}</span>
            <span className="text-neutral-400" aria-hidden="true">
              ·
            </span>
            <span>{formatDateTime(complaint.created_at)}</span>
          </span>
        }
        actions={
          complaint.shipments ? (
            <Link
              href={`/admin/shipments/${complaint.shipments.id}`}
              className={buttonStyles({ variant: "secondary" })}
            >
              <Package className="size-4" aria-hidden="true" />
              Kelola Pengiriman
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Laporan pelanggan"
              description={categoryDescription}
            />
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  Diajukan {formatDateTime(complaint.created_at)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden="true" />
                  Diperbarui {formatDateTime(complaint.updated_at)}
                </span>
              </div>
              <p className="mt-4 whitespace-pre-line rounded-2xl bg-canvas p-4 text-[15px] leading-relaxed text-neutral-800 ring-1 ring-line/60 sm:p-5">
                {complaint.description}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <MessageSquare className="size-[18px] text-neutral-500" aria-hidden="true" />
                  Status & Tanggapan
                </span>
              }
              description="Perbarui status penanganan dan tulis tanggapan yang akan dilihat pelanggan."
            />
            <div className="p-5 sm:p-6">
              <ComplaintResponseForm
                key={complaint.id}
                complaintId={complaint.id}
                initialStatus={complaint.status}
                initialResponse={complaint.admin_response ?? ""}
              />
            </div>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="Informasi pelanggan" />
            <div className="p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-sm font-extrabold text-ink">
                  {initials(customerName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{customerName}</p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                    <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{customerEmail}</span>
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-canvas p-3.5 text-xs leading-relaxed text-neutral-500 ring-1 ring-line/60">
                <UserRound className="mb-1.5 size-4 text-neutral-400" aria-hidden="true" />
                Data pelanggan hanya digunakan untuk menindaklanjuti keluhan ini. Jangan membagikannya ke pihak
                lain di luar proses penanganan.
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Paket terkait" />
            <div className="p-5">
              {complaint.shipments ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
                      <Package className="size-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold tracking-tight text-ink">
                        {complaint.shipments.tracking_number}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-500">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        {complaint.shipments.origin} → {complaint.shipments.destination}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-neutral-500">Status paket</span>
                      <ShipmentStatusBadge status={complaint.shipments.status} />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-neutral-500">Estimasi tiba</span>
                      <span className="font-semibold text-ink">
                        {complaint.shipments.estimated_delivery
                          ? formatDate(`${complaint.shipments.estimated_delivery}T00:00:00+07:00`)
                          : "—"}
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/admin/shipments/${complaint.shipments.id}`}
                    className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-5 w-full" })}
                  >
                    Buka pengiriman
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <p className="text-sm text-muted">Data paket terkait tidak tersedia.</p>
              )}
            </div>
          </Card>

          <div className="rounded-2xl bg-ink p-5 text-white shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-yellow">
              Alur status keluhan
            </p>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/65">
              <li>
                <span className="font-semibold text-white">Open</span> — laporan baru masuk.
              </li>
              <li>
                <span className="font-semibold text-white">In Progress</span> — sedang ditangani; beri info
                perkembangan.
              </li>
              <li>
                <span className="font-semibold text-white">Resolved</span> — selesai; tanggapan wajib diisi.
              </li>
              <li>
                <span className="font-semibold text-white">Closed</span> — ditutup; tanggapan wajib diisi.
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
