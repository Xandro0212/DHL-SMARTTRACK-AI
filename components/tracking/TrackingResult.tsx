import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  Package,
  Send,
  Truck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { buttonStyles } from "@/components/ui/Button";
import type { UserRole } from "@/lib/constants";
import { SHIPMENT_STATUS_META } from "@/lib/status";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { TrackingResult as TrackingResultData } from "@/types";

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
        <Icon className="size-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{label}</p>
        <p className="mt-0.5 break-words text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}

export function TrackingResultView({
  result,
  viewerRole,
  showDetailAction = true,
}: {
  result: TrackingResultData;
  viewerRole: UserRole | null;
  showDetailAction?: boolean;
}) {
  const latestEvent = result.events[0] ?? null;
  const meta = SHIPMENT_STATUS_META[result.status];
  const isOwner = result.access === "owner";
  const isAdmin = result.access === "admin";

  const shipmentBase = isAdmin ? "/admin/shipments" : "/shipments";
  const detailHref = (isOwner || isAdmin) && result.shipment_id ? `${shipmentBase}/${result.shipment_id}` : null;
  const complaintHref = isOwner && result.shipment_id ? `/complaints/new?shipment=${result.shipment_id}` : null;
  const chatHref = isOwner && result.shipment_id ? `/chat?shipment=${result.shipment_id}` : "/chat";

  return (
    <div className="space-y-5">
      {/* Ringkasan utama */}
      <Card className="overflow-hidden">
        <div className="dhl-ribbon h-1.5 w-full" aria-hidden="true" />
        <div className="p-5 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <ShipmentStatusBadge status={result.status} />
                <span className="text-xs text-neutral-500">
                  Diperbarui {formatDateTime(result.updated_at)}
                </span>
              </div>
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                Nomor resi
              </p>
              <h2 className="mt-1 break-all text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                {result.tracking_number}
              </h2>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">Asal</p>
                  <p className="text-base font-bold text-ink">{result.origin}</p>
                </div>
                <div className="flex items-center gap-1.5 px-1 text-neutral-300" aria-hidden="true">
                  <span className="h-px w-6 bg-neutral-300 sm:w-10" />
                  <Truck className="size-4 text-brand-red" />
                  <span className="h-px w-6 bg-neutral-300 sm:w-10" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">Tujuan</p>
                  <p className="text-base font-bold text-ink">{result.destination}</p>
                </div>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:flex-row lg:w-auto lg:flex-col">
              {detailHref && showDetailAction ? (
                <Link href={detailHref} className={buttonStyles({ variant: "dark", size: "sm" })}>
                  Buka detail paket
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : null}
              {complaintHref ? (
                <Link href={complaintHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  <ClipboardList className="size-4" aria-hidden="true" />
                  Ajukan keluhan
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-7 grid gap-3 border-t border-line/70 pt-5 sm:grid-cols-3">
            <div className="rounded-2xl bg-canvas p-4 ring-1 ring-line/60">
              <div className="flex items-center gap-2 text-neutral-500">
                <Package className="size-4" aria-hidden="true" />
                <p className="text-xs font-semibold">Status saat ini</p>
              </div>
              <p className="mt-2 text-sm font-bold text-ink">{result.status}</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">{meta.description}</p>
            </div>
            <div className="rounded-2xl bg-canvas p-4 ring-1 ring-line/60">
              <div className="flex items-center gap-2 text-neutral-500">
                <CalendarDays className="size-4" aria-hidden="true" />
                <p className="text-xs font-semibold">Estimasi kedatangan</p>
              </div>
              <p className="mt-2 text-sm font-bold text-ink">
                {result.estimated_delivery ? formatDate(`${result.estimated_delivery}T00:00:00+07:00`) : "Belum tersedia"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {result.status === "Delivered"
                  ? "Paket sudah diterima di alamat tujuan."
                  : "Estimasi berdasarkan data pengiriman, dapat berubah bila ada kendala."}
              </p>
            </div>
            <div className="rounded-2xl bg-canvas p-4 ring-1 ring-line/60">
              <div className="flex items-center gap-2 text-neutral-500">
                <MapPin className="size-4" aria-hidden="true" />
                <p className="text-xs font-semibold">Lokasi terakhir</p>
              </div>
              <p className="mt-2 text-sm font-bold text-ink">
                {latestEvent ? latestEvent.location : "Belum ada event tracking"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {latestEvent
                  ? `Tercatat ${formatDateTime(latestEvent.event_time)}`
                  : "Belum ada pergerakan yang tercatat untuk paket ini."}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {result.status === "Delivery Exception" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-brand-red" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-red-900">Paket mengalami kendala pengiriman</p>
              <p className="mt-0.5 text-sm leading-relaxed text-red-800/80">
                {latestEvent?.status === "Delivery Exception"
                  ? latestEvent.description
                  : "Periksa event terakhir pada timeline dan pertimbangkan untuk mengajukan keluhan."}
              </p>
            </div>
          </div>
          {complaintHref ? (
            <Link href={complaintHref} className={buttonStyles({ variant: "primary", size: "sm" })}>
              Ajukan keluhan
            </Link>
          ) : isAdmin && result.shipment_id ? (
            <Link
              href={`/admin/shipments/${result.shipment_id}`}
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              Kelola pengiriman
            </Link>
          ) : (
            <Link
              href={viewerRole ? "/dashboard" : `/login?next=${encodeURIComponent(`/tracking?number=${result.tracking_number}`)}`}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              {viewerRole ? "Ke dashboard" : "Masuk sebagai pemilik"}
            </Link>
          )}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        {/* Timeline */}
        <Card>
          <CardHeader
            title="Riwayat perjalanan"
            description={`${result.events.length} event tracking tercatat`}
          />
          <div className="p-5 sm:p-6">
            {result.events.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-4 py-10 text-center">
                <Clock className="size-8 text-neutral-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-ink">Belum ada tracking event</p>
                <p className="mt-1 max-w-sm text-sm text-muted">
                  Pengiriman sudah tercatat, tetapi belum ada pergerakan paket yang dilaporkan.
                </p>
              </div>
            ) : (
              <ol className="relative">
                {result.events.map((event, index) => {
                  const isLatest = index === 0;
                  const isLast = index === result.events.length - 1;
                  return (
                    <li key={event.id} className="relative flex gap-4 pb-7 last:pb-0">
                      {!isLast ? (
                        <span
                          className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-line"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cn(
                          "relative z-10 mt-0.5 flex size-[23px] shrink-0 items-center justify-center rounded-full ring-4",
                          isLatest
                            ? "bg-brand-yellow ring-brand-yellow/25"
                            : "bg-white ring-canvas",
                        )}
                        aria-hidden="true"
                      >
                        <span
                          className={cn(
                            "size-2.5 rounded-full",
                            isLatest ? "bg-ink" : "bg-neutral-300",
                          )}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={cn(
                                "text-sm font-bold",
                                isLatest ? "text-ink" : "text-neutral-700",
                              )}
                            >
                              {event.status}
                            </p>
                            {isLatest ? (
                              <span className="rounded-full bg-brand-yellow/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                                Terbaru
                              </span>
                            ) : null}
                          </div>
                          <p className="shrink-0 text-xs font-medium text-neutral-500">
                            {formatDateTime(event.event_time)}
                          </p>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-neutral-600">{event.description}</p>
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                          <MapPin className="size-3.5 text-brand-red" aria-hidden="true" />
                          {event.location}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </Card>

        {/* Detail */}
        <div className="space-y-5">
          <Card>
            <CardHeader title="Detail pengiriman" />
            <div className="divide-y divide-line/60 p-5 sm:p-6">
              <DetailRow icon={UserRound} label="Pengirim" value={result.sender_name} />
              <DetailRow icon={UserRound} label="Penerima" value={result.receiver_name} />
              <DetailRow icon={MapPin} label="Kota asal" value={result.origin} />
              <DetailRow icon={MapPin} label="Kota tujuan" value={result.destination} />
              <DetailRow
                icon={CalendarDays}
                label="Estimasi kedatangan"
                value={
                  result.estimated_delivery
                    ? formatDate(`${result.estimated_delivery}T00:00:00+07:00`)
                    : "Belum tersedia"
                }
              />
              <DetailRow icon={Clock} label="Dibuat pada" value={formatDateTime(result.created_at)} />
            </div>
          </Card>

          {result.is_masked ? (
            <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
                  <Lock className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">Detail pribadi disembunyikan</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {viewerRole
                      ? "Anda hanya dapat melihat data publik paket ini. Nama pengirim dan penerima lengkap hanya tersedia bagi pemilik paket atau admin."
                      : "Nama pengirim dan penerima disamarkan untuk melindungi privasi. Masuk sebagai pemilik paket untuk melihat detail lengkap dan mengelola keluhan."}
                  </p>
                  {!viewerRole ? (
                    <Link
                      href={`/login?next=${encodeURIComponent(`/tracking?number=${result.tracking_number}`)}`}
                      className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-3" })}
                    >
                      Masuk ke akun
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="relative overflow-hidden rounded-2xl bg-ink p-5 text-white shadow-card">
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="relative">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-yellow text-ink">
                <Bot className="size-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-base font-extrabold tracking-tight">Masih ada pertanyaan?</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/60">
                Tanyakan kondisi paket ini kepada SmartTrack AI Assistant. Jawabannya disusun dari data
                pengiriman yang sama dengan halaman ini.
              </p>
              {isAdmin && result.shipment_id ? (
                <Link
                  href={`/admin/shipments/${result.shipment_id}`}
                  className={buttonStyles({ variant: "yellow", size: "sm", className: "mt-4 w-full" })}
                >
                  Kelola pengiriman
                  <ExternalLink className="size-4" aria-hidden="true" />
                </Link>
              ) : viewerRole === "customer" ? (
                <Link href={chatHref} className={buttonStyles({ variant: "yellow", size: "sm", className: "mt-4 w-full" })}>
                  <Send className="size-4" aria-hidden="true" />
                  Tanya AI Assistant
                </Link>
              ) : (
                <Link
                  href={`/login?next=${encodeURIComponent("/chat")}`}
                  className={buttonStyles({ variant: "yellow", size: "sm", className: "mt-4 w-full" })}
                >
                  Masuk untuk bertanya
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {result.status === "Delivered" ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
          Paket telah diterima di {result.destination}. Jika ada kendala dengan paket yang diterima, Anda dapat
          mengajukan keluhan melalui dashboard.
        </div>
      ) : null}
    </div>
  );
}
