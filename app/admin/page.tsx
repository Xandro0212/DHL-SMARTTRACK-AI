import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Package,
  PackageCheck,
  Plus,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { DonutChart, MonthlyTrendChart, StatusBarChart } from "@/components/admin/Charts";
import { ComplaintStatusBadge, ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { getAdminAnalytics } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth";
import {
  COMPLAINT_STATUSES,
  SHIPMENT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
  type ShipmentStatus,
} from "@/lib/constants";
import { COMPLAINT_STATUS_META, SHIPMENT_STATUS_META } from "@/lib/status";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "KPI pengiriman, analitik keluhan, dan aktivitas terbaru dari database prototype.",
};

interface RecentShipmentRow {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
}

interface RecentComplaintRow {
  id: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
  shipments: { tracking_number: string } | null;
}

export default async function AdminDashboardPage() {
  const { user, supabase } = await requireAdmin("/admin");

  const [analytics, recentShipmentsResult, recentComplaintsResult] = await Promise.all([
    getAdminAnalytics(supabase),
    supabase
      .from("shipments")
      .select("id, tracking_number, origin, destination, status, estimated_delivery, created_at, profiles(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("complaints")
      .select("id, category, status, created_at, profiles(full_name, email), shipments(tracking_number)")
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  if (recentShipmentsResult.error || recentComplaintsResult.error) {
    console.error("Admin dashboard recent query error:", recentShipmentsResult.error ?? recentComplaintsResult.error);
    throw new Error("Aktivitas terbaru tidak dapat dimuat dari database.");
  }

  const recentShipments = (recentShipmentsResult.data ?? []) as unknown as RecentShipmentRow[];
  const recentComplaints = (recentComplaintsResult.data ?? []) as unknown as RecentComplaintRow[];
  const firstName = user.full_name.trim().split(/\s+/)[0] || "Admin";

  const statusChartData = SHIPMENT_STATUSES.map((status) => ({
    label: status,
    value: analytics.shipments_by_status[status],
    color: SHIPMENT_STATUS_META[status].hex,
  }));
  const complaintChartData = COMPLAINT_STATUSES.map((status) => ({
    label: status,
    value: analytics.complaints_by_status[status],
    color: COMPLAINT_STATUS_META[status].hex,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin / Customer Service"
        title={`Dashboard operasional`}
        description={`Halo ${firstName}. Semua angka di bawah dihitung langsung dari database prototype, bukan angka statis.`}
        actions={
          <>
            <Link href="/admin/reports" className={buttonStyles({ variant: "secondary" })}>
              Lihat laporan
            </Link>
            <Link href="/admin/shipments/new" className={buttonStyles({ variant: "primary" })}>
              <Plus className="size-4" aria-hidden="true" />
              Tambah Pengiriman
            </Link>
          </>
        }
      />

      {analytics.totals.exceptions > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-brand-red" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-red-900">
                {analytics.totals.exceptions} pengiriman berstatus Delivery Exception
              </p>
              <p className="mt-0.5 text-sm text-red-800/80">
                Tinjau event terakhir dan pastikan pelanggan mendapat informasi yang jelas.
              </p>
            </div>
          </div>
          <Link
            href="/admin/shipments?status=Delivery+Exception"
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            Tinjau pengiriman
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {/* KPI */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Shipments"
          value={analytics.totals.shipments}
          hint="Seluruh pengiriman yang tercatat"
          icon={Package}
          tone="yellow"
          href="/admin/shipments"
        />
        <StatCard
          label="Delivered"
          value={analytics.totals.delivered}
          hint={`${analytics.totals.exceptions} pengiriman mengalami exception`}
          icon={PackageCheck}
          tone="green"
        />
        <StatCard
          label="In Transit"
          value={analytics.totals.in_transit}
          hint="Termasuk Arrived at Facility & Out for Delivery"
          icon={Truck}
          tone="blue"
        />
        <StatCard
          label="Pending"
          value={analytics.totals.pending}
          hint="Shipment Created & Picked Up"
          icon={Clock}
          tone="violet"
        />
        <StatCard
          label="Total Complaints"
          value={analytics.totals.complaints}
          hint={`${analytics.totals.active_complaints} keluhan masih aktif`}
          icon={ClipboardList}
          tone="red"
          href="/admin/complaints"
        />
        <StatCard
          label="Resolved Complaints"
          value={analytics.totals.resolved_complaints}
          hint="Berstatus Resolved atau Closed"
          icon={CheckCircle2}
          tone="green"
          href="/admin/complaints?status=Resolved"
        />
      </div>

      {/* Analitik utama */}
      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
        <Card>
          <CardHeader
            title="Analitik pengiriman"
            description="Distribusi pengiriman berdasarkan status saat ini"
            action={
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">
                {analytics.totals.shipments} total
              </span>
            }
          />
          <div className="p-5 sm:p-6">
            <StatusBarChart data={statusChartData} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Keluhan berdasarkan status" description="Komposisi status seluruh keluhan" />
          <div className="p-5 sm:p-6">
            <DonutChart
              data={complaintChartData}
              centerLabel="Total keluhan"
              centerValue={analytics.totals.complaints}
            />
          </div>
        </Card>
      </div>

      {/* Tren & keluhan terbaru */}
      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
        <Card>
          <CardHeader
            title="Tren pengiriman"
            description="Jumlah pengiriman baru per bulan (enam bulan terakhir, waktu Asia/Jakarta)"
          />
          <div className="p-5 sm:p-6">
            <MonthlyTrendChart data={analytics.monthly_shipments} />
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader
            title="Keluhan terbaru"
            description="Laporan terakhir yang masuk"
            action={
              <Link
                href="/admin/complaints"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-red underline-offset-4 hover:underline"
              >
                Semua
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          {recentComplaints.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada keluhan"
              description="Keluhan yang dikirim pelanggan akan muncul di sini."
              className="flex-1"
            />
          ) : (
            <div className="divide-y divide-line/60">
              {recentComplaints.map((complaint) => (
                <Link
                  key={complaint.id}
                  href={`/admin/complaints/${complaint.id}`}
                  className="group flex items-start gap-3 px-5 py-3.5 transition hover:bg-neutral-50/80 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink group-hover:text-brand-red">
                      {complaint.category}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">
                      {complaint.profiles?.full_name ?? "Pelanggan"} ·{" "}
                      {complaint.shipments?.tracking_number ?? "Tanpa resi"}
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-400">{formatDateTime(complaint.created_at)}</p>
                  </div>
                  <ComplaintStatusBadge status={complaint.status} />
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Pengiriman terbaru */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Pengiriman terbaru"
          description="Lima pengiriman yang paling baru dibuat"
          action={
            <Link
              href="/admin/shipments"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-red underline-offset-4 hover:underline"
            >
              Kelola semua
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
        {recentShipments.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Belum ada pengiriman"
            description="Tambahkan pengiriman pertama untuk mulai mengelola data logistik."
            action={
              <Link href="/admin/shipments/new" className={buttonStyles({ variant: "primary", size: "sm" })}>
                <Plus className="size-4" aria-hidden="true" />
                Tambah pengiriman
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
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
                {recentShipments.map((shipment) => (
                  <tr key={shipment.id} className="transition hover:bg-neutral-50/70">
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/shipments/${shipment.id}`}
                        className="font-extrabold tracking-tight text-ink underline-offset-4 hover:text-brand-red hover:underline"
                      >
                        {shipment.tracking_number}
                      </Link>
                      <p className="mt-0.5 text-xs text-neutral-400">{formatDateTime(shipment.created_at)}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-ink">{shipment.profiles?.full_name ?? "—"}</p>
                      <p className="text-xs text-neutral-500">{shipment.profiles?.email ?? "—"}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-neutral-700">
                      <span className="inline-flex items-center gap-1.5">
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
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/admin/shipments/${shipment.id}`}
                        className={buttonStyles({ variant: "secondary", size: "sm" })}
                      >
                        Kelola
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
