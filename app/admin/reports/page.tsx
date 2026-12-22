import type { Metadata } from "next";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Package,
  TrendingUp,
} from "lucide-react";
import {
  DonutChart,
  MonthlyTrendChart,
  StatusBarChart,
} from "@/components/admin/Charts";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { getAdminAnalytics } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  SHIPMENT_STATUSES,
} from "@/lib/constants";
import { COMPLAINT_STATUS_META, SHIPMENT_STATUS_META } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Reports & Analytics",
  description: "Analitik pengiriman dan keluhan beserta ekspor laporan CSV dari data database.",
};

function percent(part: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

export default async function AdminReportsPage() {
  const { supabase } = await requireAdmin("/admin/reports");
  const analytics = await getAdminAnalytics(supabase);
  const { totals } = analytics;

  const deliveryRate = percent(totals.delivered, totals.shipments);
  const resolutionRate = percent(totals.resolved_complaints, totals.complaints);

  const shipmentChart = SHIPMENT_STATUSES.map((status) => ({
    label: status,
    value: analytics.shipments_by_status[status],
    color: SHIPMENT_STATUS_META[status].hex,
  }));
  const complaintStatusChart = COMPLAINT_STATUSES.map((status) => ({
    label: status,
    value: analytics.complaints_by_status[status],
    color: COMPLAINT_STATUS_META[status].hex,
  }));
  const complaintCategoryChart = COMPLAINT_CATEGORIES.map((category, index) => ({
    label: category,
    value: analytics.complaints_by_category[category],
    color: ["#D40511", "#F59E0B", "#2563EB", "#7C3AED", "#737373"][index] ?? "#737373",
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics & Reports"
        title="Laporan & Analitik"
        description={`Seluruh metrik dihitung dari database pada ${formatDateTime(analytics.generated_at)} WIB.`}
        actions={
          <>
            <a
              href="/api/admin/reports/export?type=shipments"
              className={buttonStyles({ variant: "secondary" })}
            >
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              Ekspor Shipments
            </a>
            <a
              href="/api/admin/reports/export?type=complaints"
              className={buttonStyles({ variant: "primary" })}
            >
              <Download className="size-4" aria-hidden="true" />
              Ekspor Complaints
            </a>
          </>
        }
      />

      {/* Metrik turunan */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Delivery Success Rate"
          value={deliveryRate}
          hint={`${totals.delivered} dari ${totals.shipments} pengiriman berstatus Delivered`}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Complaint Resolution Rate"
          value={resolutionRate}
          hint={`${totals.resolved_complaints} dari ${totals.complaints} keluhan Resolved/Closed`}
          icon={CheckCircle2}
          tone="yellow"
        />
        <StatCard
          label="Keluhan Aktif"
          value={totals.active_complaints}
          hint="Berstatus Open atau In Progress"
          icon={ClipboardList}
          tone="red"
          href="/admin/complaints"
        />
        <StatCard
          label="Delivery Exception"
          value={totals.exceptions}
          hint={`${totals.in_transit} pengiriman sedang dalam perjalanan`}
          icon={AlertTriangle}
          tone="neutral"
          href="/admin/shipments?status=Delivery+Exception"
        />
      </div>

      {/* Tren bulanan */}
      <Card>
        <CardHeader
          title="Tren pengiriman bulanan"
          description="Jumlah pengiriman baru per bulan selama enam bulan terakhir (kalender Asia/Jakarta)"
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">
              <Package className="size-3.5" aria-hidden="true" />
              {totals.shipments} total pengiriman
            </span>
          }
        />
        <div className="p-5 sm:p-6">
          <MonthlyTrendChart data={analytics.monthly_shipments} />
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Distribusi status pengiriman"
            description="Jumlah dan persentase pengiriman untuk setiap status"
          />
          <div className="p-5 sm:p-6">
            <StatusBarChart data={shipmentChart} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Kategori keluhan"
            description="Kategori yang paling sering dilaporkan pelanggan"
          />
          <div className="p-5 sm:p-6">
            {totals.complaints === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-neutral-50/60 p-6 text-center text-sm text-muted">
                Belum ada keluhan yang tercatat.
              </p>
            ) : (
              <StatusBarChart data={complaintCategoryChart} />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader
            title="Status keluhan"
            description="Komposisi keluhan berdasarkan status penanganan"
          />
          <div className="p-5 sm:p-6">
            <DonutChart
              data={complaintStatusChart}
              centerLabel="Total keluhan"
              centerValue={totals.complaints}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Ekspor laporan CSV"
            description="Unduh data mentah untuk diolah di spreadsheet"
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-white text-ink shadow-soft ring-1 ring-line">
                <Package className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-ink">Laporan Shipments</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-neutral-500">
                Nomor resi, status, rute, pengirim, penerima, estimasi, data pelanggan, dan timestamp.
              </p>
              <a
                href="/api/admin/reports/export?type=shipments"
                className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4 w-full" })}
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                Unduh CSV
              </a>
            </div>

            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-white text-ink shadow-soft ring-1 ring-line">
                <ClipboardList className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-ink">Laporan Complaints</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-neutral-500">
                Nomor resi, data pelanggan, kategori, status, deskripsi keluhan, tanggapan admin, dan timestamp.
              </p>
              <a
                href="/api/admin/reports/export?type=complaints"
                className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4 w-full" })}
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                Unduh CSV
              </a>
            </div>
          </div>
          <div className="border-t border-line/70 px-5 py-4 text-xs leading-relaxed text-neutral-500 sm:px-6">
            File CSV menggunakan UTF-8 dengan BOM agar kompatibel dengan Excel. Ekspor hanya dapat diakses oleh
            admin yang terautentikasi.
          </div>
        </Card>
      </div>

      <div className="rounded-2xl border border-line/80 bg-white p-5 text-xs leading-relaxed text-neutral-500 shadow-card sm:p-6">
        <p className="font-bold text-ink">Definisi metrik</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>
            <span className="font-semibold text-neutral-700">In Transit</span> mencakup status In Transit, Arrived
            at Facility, dan Out for Delivery.
          </li>
          <li>
            <span className="font-semibold text-neutral-700">Pending</span> mencakup Shipment Created dan Picked Up.
          </li>
          <li>
            <span className="font-semibold text-neutral-700">Resolved Complaints</span> mencakup status Resolved dan
            Closed.
          </li>
          <li>Tren bulanan memakai zona waktu Asia/Jakarta dan hanya menghitung pengiriman yang dibuat dalam enam bulan terakhir.</li>
        </ul>
      </div>
    </div>
  );
}
