import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  ClipboardList,
  Package,
  PackageCheck,
  PackageOpen,
  Sparkles,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { TrackingForm } from "@/components/tracking/TrackingForm";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { requireCustomer } from "@/lib/auth";
import {
  ACTIVE_COMPLAINT_STATUSES,
  IN_TRANSIT_SHIPMENT_STATUSES,
  PENDING_SHIPMENT_STATUSES,
  type ComplaintStatus,
  type ShipmentStatus,
} from "@/lib/constants";
import { cn, formatDate, formatLongDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Ringkasan pengiriman, keluhan, dan akses cepat ke SmartTrack AI Assistant.",
};

interface DashboardShipment {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  updated_at: string;
}

interface DashboardComplaint {
  id: string;
  status: ComplaintStatus;
}

export default async function CustomerDashboardPage() {
  const { user, supabase } = await requireCustomer("/dashboard");

  const [shipmentsResult, complaintsResult] = await Promise.all([
    supabase
      .from("shipments")
      .select("id, tracking_number, origin, destination, status, estimated_delivery, updated_at")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("complaints").select("id, status").eq("customer_id", user.id),
  ]);

  if (shipmentsResult.error || complaintsResult.error) {
    console.error("Dashboard query error:", shipmentsResult.error ?? complaintsResult.error);
    throw new Error("Data dashboard tidak dapat dimuat dari database.");
  }

  const shipments = (shipmentsResult.data ?? []) as DashboardShipment[];
  const complaints = (complaintsResult.data ?? []) as DashboardComplaint[];

  const totalShipments = shipments.length;
  const delivered = shipments.filter((item) => item.status === "Delivered").length;
  const inTransit = shipments.filter((item) =>
    (IN_TRANSIT_SHIPMENT_STATUSES as readonly string[]).includes(item.status),
  ).length;
  const pending = shipments.filter((item) =>
    (PENDING_SHIPMENT_STATUSES as readonly string[]).includes(item.status),
  ).length;
  const exceptions = shipments.filter((item) => item.status === "Delivery Exception").length;
  const activeComplaints = complaints.filter((item) =>
    (ACTIVE_COMPLAINT_STATUSES as readonly string[]).includes(item.status),
  ).length;
  const recentShipments = shipments.slice(0, 5);
  const firstName = user.full_name.trim().split(/\s+/)[0] || user.full_name;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={formatLongDate(new Date())}
        title={`Selamat datang, ${firstName}`}
        description="Pantau pengiriman Anda, tanyakan kondisi paket kepada AI Assistant, dan kelola keluhan dari satu dashboard."
        actions={
          <>
            <Link href="/tracking" className={buttonStyles({ variant: "secondary" })}>
              <PackageOpen className="size-4" aria-hidden="true" />
              Lacak Paket
            </Link>
            <Link href="/chat" className={buttonStyles({ variant: "dark" })}>
              <Sparkles className="size-4" aria-hidden="true" />
              Tanya AI
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Paket"
          value={totalShipments}
          hint={`${pending} paket menunggu penjemputan`}
          icon={Package}
          tone="yellow"
          href="/shipments"
        />
        <StatCard
          label="Dalam Perjalanan"
          value={inTransit}
          hint={`${exceptions} paket mengalami kendala`}
          icon={Truck}
          tone="blue"
        />
        <StatCard
          label="Terkirim"
          value={delivered}
          hint="Paket berstatus Delivered"
          icon={PackageCheck}
          tone="green"
        />
        <StatCard
          label="Keluhan Aktif"
          value={activeComplaints}
          hint={`${complaints.length} keluhan tercatat total`}
          icon={ClipboardList}
          tone={activeComplaints > 0 ? "red" : "neutral"}
          href="/complaints"
        />
      </div>

      {exceptions > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-red ring-1 ring-red-200">
              <Truck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-red-900">
                {exceptions} paket mengalami Delivery Exception
              </p>
              <p className="mt-0.5 text-sm text-red-800/80">
                Periksa event terakhir atau ajukan keluhan agar Customer Service dapat membantu.
              </p>
            </div>
          </div>
          <Link href="/shipments?status=Delivery+Exception" className={buttonStyles({ variant: "secondary", size: "sm" })}>
            Lihat paket bermasalah
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.55fr_0.85fr]">
        {/* Pengiriman terbaru */}
        <Card className="overflow-hidden">
          <CardHeader
            title="Pengiriman terbaru"
            description="Lima paket terakhir yang tercatat di akun Anda"
            action={
              <Link
                href="/shipments"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-red underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
              >
                Lihat semua
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />

          {recentShipments.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="Belum ada pengiriman"
              description="Paket yang tercatat atas akun Anda akan muncul di sini. Anda tetap dapat melacak paket siapa pun melalui halaman tracking menggunakan nomor resi."
              action={
                <Link href="/tracking" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  Lacak dengan nomor resi
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-line/70">
              {recentShipments.map((shipment) => (
                <Link
                  key={shipment.id}
                  href={`/shipments/${shipment.id}`}
                  className="group flex flex-col gap-3 px-5 py-4 transition hover:bg-neutral-50/80 sm:flex-row sm:items-center sm:gap-4 sm:px-6"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition group-hover:bg-brand-yellow/25 group-hover:text-amber-800">
                      <Package className="size-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold tracking-tight text-ink">
                        {shipment.tracking_number}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500">
                        <span className="truncate">{shipment.origin}</span>
                        <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{shipment.destination}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pl-[58px] sm:flex-col sm:items-end sm:gap-1.5 sm:pl-0">
                    <ShipmentStatusBadge status={shipment.status} />
                    <p className="text-xs text-neutral-500">
                      {shipment.status === "Delivered" ? "Terkirim" : "Estimasi"}{" "}
                      <span className="font-semibold text-neutral-700">
                        {shipment.estimated_delivery
                          ? formatDate(`${shipment.estimated_delivery}T00:00:00+07:00`)
                          : "—"}
                      </span>
                    </p>
                  </div>

                  <ArrowUpRight
                    className="hidden size-4 shrink-0 text-neutral-300 transition group-hover:text-brand-red sm:block"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Sidebar aksi */}
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-yellow/25 text-amber-800">
                <PackageOpen className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-ink">Lacak cepat</h2>
                <p className="text-xs text-muted">Cek resi apa pun tanpa meninggalkan dashboard</p>
              </div>
            </div>
            <div className="mt-4">
              <TrackingForm size="md" inputId="dashboard-tracking-number" />
            </div>
          </Card>

          <div className="relative overflow-hidden rounded-2xl bg-ink p-5 text-white shadow-card sm:p-6">
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
            <div
              className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-brand-yellow/20 blur-2xl"
              aria-hidden="true"
            />
            <div className="relative">
              <div className="flex items-center justify-between">
                <div className="flex size-11 items-center justify-center rounded-xl bg-brand-yellow text-ink">
                  <Bot className="size-5" aria-hidden="true" />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-brand-yellow">
                  <span className="size-1.5 rounded-full bg-brand-yellow" aria-hidden="true" />
                  Berbasis data
                </span>
              </div>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight">SmartTrack AI Assistant</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Tanyakan status paket, riwayat perjalanan, atau kendala pengiriman dengan bahasa sehari-hari.
                Jawaban hanya disusun dari data pengiriman Anda.
              </p>
              <Link href="/chat" className={buttonStyles({ variant: "yellow", className: "mt-5 w-full" })}>
                Mulai percakapan
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold tracking-tight text-ink">Keluhan Anda</h2>
                <p className="mt-0.5 text-xs text-muted">Ringkasan laporan yang pernah diajukan</p>
              </div>
              <div className={cn("flex size-10 items-center justify-center rounded-xl", activeComplaints > 0 ? "bg-red-50 text-brand-red" : "bg-neutral-100 text-neutral-500")}>
                <ClipboardList className="size-5" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-canvas p-3.5 ring-1 ring-line/60">
                <p className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">{activeComplaints}</p>
                <p className="mt-0.5 text-xs text-neutral-500">Sedang diproses</p>
              </div>
              <div className="rounded-xl bg-canvas p-3.5 ring-1 ring-line/60">
                <p className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                  {complaints.length - activeComplaints}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">Selesai / ditutup</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Link href="/complaints/new" className={buttonStyles({ variant: "secondary", size: "sm", className: "flex-1" })}>
                Ajukan keluhan
              </Link>
              <Link href="/complaints" className={buttonStyles({ variant: "ghost", size: "sm", className: "flex-1" })}>
                Lihat semua
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
