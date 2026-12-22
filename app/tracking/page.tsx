import type { Metadata } from "next";
import { AlertCircle, Info, PackageSearch, ShieldCheck, Timer } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { TrackingForm } from "@/components/tracking/TrackingForm";
import { TrackingHeader } from "@/components/tracking/TrackingHeader";
import { TrackingResultView } from "@/components/tracking/TrackingResult";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_TRACKING_NUMBERS } from "@/lib/constants";
import { getTrackingByNumber } from "@/lib/tracking";

export const metadata: Metadata = {
  title: "Lacak Paket",
  description:
    "Masukkan nomor resi untuk melihat status, lokasi terakhir, estimasi kedatangan, dan timeline pengiriman paket Anda.",
};

const infoItems = [
  {
    icon: ShieldCheck,
    title: "Data asli dari database",
    description: "Status dan timeline diambil langsung dari tabel pengiriman, bukan konten statis.",
  },
  {
    icon: Timer,
    title: "Estimasi yang transparan",
    description: "Estimasi kedatangan mengikuti data pengiriman dan dapat berubah bila ada kendala.",
  },
  {
    icon: Info,
    title: "Privasi terjaga",
    description: "Nama pengirim dan penerima disamarkan untuk publik. Pemilik paket melihat detail lengkap setelah masuk.",
  },
];

export default async function TrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ number?: string }>;
}) {
  const params = await searchParams;
  const rawNumber = (params.number ?? "").trim();

  // Viewer dibaca lebih dulu agar pemilik paket/admin memperoleh data lengkap,
  // sementara pengunjung publik hanya menerima data yang sudah disamarkan.
  const viewer = await getCurrentUser();
  const finalLookup = rawNumber ? await getTrackingByNumber(rawNumber, viewer) : null;

  return (
    <div className="min-h-screen bg-canvas">
      <TrackingHeader />

      <main className="relative overflow-hidden">
        <section className="relative border-b border-line/70 bg-white">
          <div className="bg-dot-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand-yellow/25 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-14 lg:px-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Package Tracking</p>
            <h1 className="mt-2 max-w-2xl text-[32px] font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              Lacak pengiriman Anda
            </h1>
            <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">
              Masukkan nomor resi untuk melihat status terkini, lokasi terakhir, estimasi kedatangan, dan seluruh
              riwayat perjalanan paket.
            </p>
            <div className="mt-7 max-w-2xl">
              <TrackingForm
                defaultValue={rawNumber}
                showDemoNumbers
                demoNumbers={DEMO_TRACKING_NUMBERS}
                inputId="page-tracking-number"
              />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          {!rawNumber ? (
            <div className="space-y-5">
              <Card className="p-8 text-center sm:p-12">
                <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-yellow/25 text-amber-800">
                  <PackageSearch className="size-8" aria-hidden="true" />
                </div>
                <h2 className="mt-5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                  Masukkan nomor resi untuk memulai
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
                  Nomor resi terdiri dari awalan <span className="font-semibold text-ink">DHL</span> diikuti 9–12
                  digit angka, contohnya <span className="font-semibold text-ink">DHL123456789</span>. Gunakan
                  nomor demo di atas untuk mencoba dengan data dummy.
                </p>
              </Card>

              <div className="grid gap-4 md:grid-cols-3">
                {infoItems.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-ink">
                      <item.icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-ink">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : finalLookup?.ok ? (
            <div className="animate-enter">
              <TrackingResultView result={finalLookup.data} viewerRole={viewer?.role ?? null} />
            </div>
          ) : (
            <div className="space-y-5">
              {finalLookup?.reason === "not_found" ? (
                <Card className="p-8 text-center sm:p-12">
                  <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-red-50 text-brand-red">
                    <PackageSearch className="size-8" aria-hidden="true" />
                  </div>
                  <h2 className="mt-5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                    Nomor resi tidak ditemukan
                  </h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
                    Kami tidak menemukan pengiriman dengan nomor{" "}
                    <span className="font-bold text-ink">{rawNumber.toUpperCase()}</span>. Periksa kembali
                    penulisan nomor resi, atau gunakan salah satu nomor demo di atas.
                  </p>
                </Card>
              ) : (
                <Alert
                  variant={finalLookup?.reason === "config" ? "warning" : "error"}
                  title={
                    finalLookup?.reason === "config"
                      ? "Layanan tracking belum tersedia"
                      : finalLookup?.reason === "invalid"
                        ? "Format nomor resi tidak valid"
                        : "Gagal mengambil data tracking"
                  }
                  action={<AlertCircle className="size-5 opacity-60" aria-hidden="true" />}
                >
                  {finalLookup?.message ?? "Terjadi kesalahan saat mengambil data tracking."}
                </Alert>
              )}

              <div className="grid gap-4 md:grid-cols-3">
                {infoItems.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-ink">
                      <item.icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-ink">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
