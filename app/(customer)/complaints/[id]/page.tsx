import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheck,
  Clock,
  Headset,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComplaintStatusBadge, ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { requireCustomer } from "@/lib/auth";
import { COMPLAINT_CATEGORY_DESCRIPTIONS } from "@/lib/status";
import { cn, formatDate, formatDateTime, isUuid } from "@/lib/utils";
import type { ComplaintWithRelations } from "@/types";

export const metadata: Metadata = {
  title: "Detail Keluhan",
  description: "Lihat detail keluhan, status penanganan, dan tanggapan Customer Service.",
};

const statusFlow = [
  { status: "Open", description: "Keluhan diterima dan menunggu peninjauan." },
  { status: "In Progress", description: "Customer Service sedang menangani laporan Anda." },
  { status: "Resolved", description: "Keluhan telah diselesaikan beserta tanggapannya." },
  { status: "Closed", description: "Keluhan ditutup setelah penyelesaian dikonfirmasi." },
] as const;

export default async function CustomerComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { user, supabase } = await requireCustomer(`/complaints/${id}`);

  const { data, error } = await supabase
    .from("complaints")
    .select(
      "id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at, shipments(id, tracking_number, status, origin, destination, estimated_delivery)",
    )
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Complaint detail query error:", error.message);
    throw new Error("Detail keluhan tidak dapat dimuat dari database.");
  }
  if (!data) notFound();

  const complaint = data as unknown as ComplaintWithRelations;
  const currentIndex = statusFlow.findIndex((item) => item.status === complaint.status);
  const isResolved = complaint.status === "Resolved" || complaint.status === "Closed";
  const categoryDescription =
    COMPLAINT_CATEGORY_DESCRIPTIONS[
      complaint.category as keyof typeof COMPLAINT_CATEGORY_DESCRIPTIONS
    ] ?? "Keluhan pengiriman.";

  return (
    <div className="space-y-5">
      <Link
        href="/complaints"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke My Complaints
      </Link>

      <div className="grid gap-5 xl:grid-cols-[1.45fr_0.75fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="dhl-ribbon h-1.5 w-full" aria-hidden="true" />
            <div className="p-5 sm:p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-red">Keluhan pelanggan</p>
                  <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {complaint.category}
                  </h1>
                  <p className="mt-1.5 text-sm text-muted">{categoryDescription}</p>
                </div>
                <ComplaintStatusBadge status={complaint.status} className="self-start" />
              </div>

              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line/70 pt-4 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  Diajukan {formatDateTime(complaint.created_at)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden="true" />
                  Diperbarui {formatDateTime(complaint.updated_at)}
                </span>
              </div>

              <div className="mt-6">
                <h2 className="text-sm font-bold text-ink">Deskripsi masalah</h2>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-neutral-700">
                  {complaint.description}
                </p>
              </div>
            </div>
          </Card>

          {complaint.admin_response ? (
            <Card className="overflow-hidden border-brand-yellow/60">
              <div className="flex items-start gap-3.5 bg-brand-yellow/15 p-5 sm:p-6">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-ink">
                  <Headset className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-extrabold text-ink">Tanggapan Customer Service</p>
                    <p className="text-xs text-amber-900/60">{formatDateTime(complaint.updated_at)}</p>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-neutral-800">
                    {complaint.admin_response}
                  </p>
                </div>
              </div>
            </Card>
          ) : (
            <div className="flex items-start gap-3.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-5 sm:p-6">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 ring-1 ring-blue-200">
                <MessageSquare className="size-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-blue-950">Belum ada tanggapan</p>
                <p className="mt-1 text-sm leading-relaxed text-blue-900/75">
                  Laporan Anda sudah masuk ke sistem dan sedang menunggu peninjauan Customer Service. Anda dapat
                  kembali ke halaman ini untuk melihat perkembangan dan tanggapannya.
                </p>
              </div>
            </div>
          )}

          {isResolved ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-emerald-900">
                    Keluhan {complaint.status === "Closed" ? "telah ditutup" : "telah diselesaikan"}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-emerald-800/80">
                    {complaint.status === "Closed"
                      ? "Tidak ada tindakan lanjutan yang diperlukan. Anda tetap dapat membuat keluhan baru bila menemukan kendala lain."
                      : "Customer Service telah memberikan tanggapan akhir. Keluhan dapat ditutup setelah penanganan selesai."}
                  </p>
                </div>
              </div>
              <Link
                href="/complaints/new"
                className={buttonStyles({ variant: "secondary", size: "sm", className: "shrink-0" })}
              >
                <Plus className="size-4" aria-hidden="true" />
                Keluhan baru
              </Link>
            </div>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="Paket terkait" />
            <div className="p-5">
              {complaint.shipments ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
                        <Package className="size-5" aria-hidden="true" />
                      </div>
                      <p className="text-sm font-extrabold tracking-tight text-ink">
                        {complaint.shipments.tracking_number}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-neutral-500">Status paket</span>
                      <ShipmentStatusBadge status={complaint.shipments.status} />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-neutral-500">
                        <MapPin className="size-3.5" aria-hidden="true" /> Rute
                      </span>
                      <span className="font-semibold text-ink">
                        {complaint.shipments.origin} → {complaint.shipments.destination}
                      </span>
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
                    href={`/shipments/${complaint.shipments.id}`}
                    className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-5 w-full" })}
                  >
                    Lihat detail paket
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <p className="text-sm text-muted">Data paket terkait tidak tersedia.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Perkembangan keluhan" />
            <div className="p-5">
              <ol className="space-y-0">
                {statusFlow.map((step, index) => {
                  const done = currentIndex >= 0 && index < currentIndex;
                  const current = index === currentIndex;
                  const isLast = index === statusFlow.length - 1;
                  return (
                    <li key={step.status} className="relative flex gap-3.5 pb-6 last:pb-0">
                      {!isLast ? (
                        <span
                          className={cn(
                            "absolute left-[11px] top-6 h-[calc(100%-12px)] w-px",
                            done || current ? "bg-brand-yellow" : "bg-line",
                          )}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cn(
                          "relative z-10 flex size-[23px] shrink-0 items-center justify-center rounded-full ring-4",
                          current
                            ? "bg-ink text-white ring-neutral-200"
                            : done
                              ? "bg-brand-yellow text-ink ring-brand-yellow/20"
                              : "bg-white text-neutral-300 ring-canvas",
                        )}
                        aria-hidden="true"
                      >
                        {done ? (
                          <Check className="size-3.5" />
                        ) : (
                          <span className={cn("size-2 rounded-full", current ? "bg-brand-yellow" : "bg-neutral-300")} />
                        )}
                      </span>
                      <div className="-mt-0.5">
                        <p
                          className={cn(
                            "text-sm font-bold",
                            current ? "text-ink" : done ? "text-neutral-700" : "text-neutral-400",
                          )}
                        >
                          {step.status}
                          {current ? (
                            <span className="ml-2 rounded-full bg-brand-yellow/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                              Saat ini
                            </span>
                          ) : null}
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 text-xs leading-relaxed",
                            current || done ? "text-neutral-500" : "text-neutral-400",
                          )}
                        >
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Card>

          <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2 text-neutral-500">
              <Tag className="size-4" aria-hidden="true" />
              <p className="text-xs font-semibold uppercase tracking-wider">Kategori</p>
            </div>
            <p className="mt-2 text-sm font-bold text-ink">{complaint.category}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{categoryDescription}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
