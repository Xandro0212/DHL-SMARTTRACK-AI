import type { Metadata } from "next";
import { ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { ShipmentForm, type ShipmentCustomerOption } from "@/components/admin/ShipmentForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Tambah Pengiriman",
  description: "Buat data pengiriman baru untuk pelanggan beserta tracking event awal.",
};

export default async function NewShipmentPage() {
  const { supabase } = await requireAdmin("/admin/shipments/new");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "customer")
    .order("full_name", { ascending: true });

  if (error) {
    console.error("New shipment customers query error:", error.message);
    throw new Error("Daftar pelanggan tidak dapat dimuat dari database.");
  }

  const customers = (data ?? []) as ShipmentCustomerOption[];

  return (
    <div className="space-y-5">
      <Link
        href="/admin/shipments"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke Shipment Management
      </Link>

      <PageHeader
        eyebrow="Admin / Customer Service"
        title="Tambah Pengiriman"
        description="Lengkapi data pengiriman. Nomor resi harus unik dan pelanggan harus memilih akun customer yang terdaftar."
      />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_0.5fr]">
        <Card className="p-5 sm:p-7">
          <ShipmentForm mode="create" customers={customers} />
        </Card>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2 text-neutral-500">
              <Info className="size-4" aria-hidden="true" />
              <p className="text-xs font-bold uppercase tracking-wider">Yang terjadi setelah disimpan</p>
            </div>
            <ol className="mt-4 space-y-3.5 text-sm leading-relaxed text-neutral-600">
              <li className="flex gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                  1
                </span>
                Data pengiriman disimpan ke tabel <code className="rounded bg-neutral-100 px-1 text-xs">shipments</code>.
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                  2
                </span>
                Satu tracking event awal dibuat otomatis di kota asal dengan status yang dipilih.
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-[11px] font-extrabold text-ink">
                  3
                </span>
                Paket langsung muncul di My Shipments pelanggan dan dapat dilacak lewat halaman tracking.
              </li>
            </ol>
          </div>

          <div className="rounded-2xl bg-ink p-5 text-white shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-yellow">Catatan</p>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Gunakan data dummy untuk demonstrasi. Jangan memasukkan identitas, alamat, atau nomor telepon asli
              pelanggan.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
