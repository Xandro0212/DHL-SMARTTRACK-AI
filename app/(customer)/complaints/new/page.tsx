import type { Metadata } from "next";
import { ArrowLeft, PackageOpen } from "lucide-react";
import Link from "next/link";
import { ComplaintForm, type ComplaintShipmentOption } from "@/components/complaints/ComplaintForm";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSearchParam } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { isUuid } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ajukan Keluhan",
  description: "Buat laporan keluhan untuk paket yang bermasalah dan pantau penyelesaiannya.",
};

export default async function NewComplaintPage({
  searchParams,
}: {
  searchParams: Promise<{ shipment?: string }>;
}) {
  const { user, supabase } = await requireCustomer("/complaints/new");
  const params = await searchParams;
  const requestedShipment = getSearchParam(params.shipment);

  const { data, error } = await supabase
    .from("shipments")
    .select("id, tracking_number, origin, destination, status")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("New complaint shipments query error:", error.message);
    throw new Error("Daftar paket tidak dapat dimuat dari database.");
  }

  const shipments = (data ?? []) as ComplaintShipmentOption[];
  const defaultShipmentId =
    isUuid(requestedShipment) && shipments.some((item) => item.id === requestedShipment)
      ? requestedShipment
      : undefined;

  return (
    <div className="space-y-5">
      <Link
        href="/complaints"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke My Complaints
      </Link>

      <PageHeader
        eyebrow="Customer"
        title="Ajukan Keluhan"
        description="Pilih paket, tentukan kategori, lalu jelaskan kendala yang Anda alami. Laporan akan ditinjau oleh Customer Service."
      />

      {shipments.length === 0 ? (
        <Card>
          <EmptyState
            icon={PackageOpen}
            title="Belum ada paket untuk dikeluhkan"
            description="Keluhan harus terkait dengan paket yang tercatat di akun Anda. Saat ini belum ada paket yang terdaftar pada akun ini."
            action={
              <Link href="/dashboard" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                Kembali ke dashboard
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.5fr_0.7fr]">
          <Card className="p-5 sm:p-7">
            <ComplaintForm shipments={shipments} defaultShipmentId={defaultShipmentId} />
          </Card>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
              <h2 className="text-sm font-bold text-ink">Agar keluhan cepat ditangani</h2>
              <ul className="mt-3 space-y-3 text-sm leading-relaxed text-neutral-600">
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                    1
                  </span>
                  Jelaskan kronologi secara spesifik: kapan kejadian, apa yang terlihat di tracking, dan dampaknya.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                    2
                  </span>
                  Pilih kategori yang paling sesuai agar laporan diteruskan ke tim yang tepat.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                    3
                  </span>
                  Pantau status dan tanggapan di halaman detail keluhan.
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-ink p-5 text-white shadow-card">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-yellow">Catatan</p>
              <p className="mt-2 text-sm leading-relaxed text-white/65">
                Aplikasi ini adalah prototype akademik dengan data dummy. Keluhan yang dikirim disimpan di database
                prototype dan tidak diteruskan ke layanan pelanggan DHL yang sebenarnya.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
