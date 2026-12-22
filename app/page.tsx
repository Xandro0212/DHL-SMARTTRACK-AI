import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  MessageSquare,
  PackageSearch,
  Route,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Truck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { TrackingForm } from "@/components/tracking/TrackingForm";
import { buttonStyles } from "@/components/ui/Button";
import { DEMO_TRACKING_NUMBERS } from "@/lib/constants";

const services = [
  {
    icon: PackageSearch,
    title: "Package Tracking",
    description:
      "Masukkan nomor resi dan lihat status terkini, lokasi terakhir, estimasi kedatangan, hingga timeline perjalanan paket.",
    points: ["Status dari database pengiriman", "Timeline event yang konsisten", "Bisa diakses tanpa login"],
    accent: "bg-brand-yellow/25 text-amber-800",
  },
  {
    icon: Bot,
    title: "SmartTrack AI Assistant",
    description:
      "Tanyakan kondisi paket dengan bahasa sehari-hari. AI membaca data pengiriman Anda, lalu menjelaskannya dengan ringkas.",
    points: ["Memahami pertanyaan bahasa Indonesia", "Tidak mengarang lokasi atau estimasi", "Riwayat percakapan tersimpan"],
    accent: "bg-red-50 text-brand-red",
  },
  {
    icon: ClipboardList,
    title: "Complaint Management",
    description:
      "Ajukan keluhan untuk paket yang bermasalah, lalu pantau status dan tanggapan Customer Service dalam satu tempat.",
    points: ["Lima kategori keluhan", "Status Open hingga Closed", "Tanggapan admin tercatat"],
    accent: "bg-blue-50 text-blue-700",
  },
];

const steps = [
  {
    icon: ScanSearch,
    step: "01",
    title: "Lacak paket",
    description: "Masukkan nomor resi untuk melihat status dan riwayat perjalanan paket Anda.",
  },
  {
    icon: Sparkles,
    step: "02",
    title: "Tanya AI Assistant",
    description: "Butuh penjelasan? Tanyakan langsung dan AI akan menjawab berdasarkan data paket Anda.",
  },
  {
    icon: FileText,
    step: "03",
    title: "Ajukan keluhan",
    description: "Temukan kendala? Buat laporan dengan kategori yang sesuai agar mudah ditindaklanjuti.",
  },
  {
    icon: ClipboardList,
    step: "04",
    title: "Pantau penyelesaian",
    description: "Ikuti perkembangan keluhan dan baca tanggapan Customer Service kapan saja.",
  },
];

function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[460px]" aria-label="Ilustrasi antarmuka pelacakan paket">
      <div
        className="absolute -left-8 -top-8 size-36 rounded-full bg-brand-yellow/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-10 -right-6 size-44 rounded-full bg-brand-red/25 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative rotate-[1.2deg] rounded-[28px] border border-white/10 bg-white p-3 shadow-float">
        <div className="rounded-[20px] bg-ink p-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
              Ilustrasi antarmuka
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-yellow/15 px-2.5 py-1 text-[11px] font-semibold text-brand-yellow ring-1 ring-inset ring-brand-yellow/25">
              <span className="size-1.5 rounded-full bg-brand-yellow" aria-hidden="true" />
              In Transit
            </span>
          </div>

          <p className="mt-4 text-[11px] font-medium uppercase tracking-widest text-white/45">Nomor resi</p>
          <p className="mt-0.5 text-xl font-extrabold tracking-tight">DHL ••• ••• •••</p>

          <div className="mt-5 flex items-center gap-3">
            <div>
              <p className="text-[11px] text-white/45">Asal</p>
              <p className="text-sm font-bold">Jakarta</p>
            </div>
            <div className="relative flex h-6 flex-1 items-center" aria-hidden="true">
              <div className="h-px w-full bg-white/20" />
              <Truck className="absolute left-1/2 size-4 -translate-x-1/2 bg-ink px-0.5 text-brand-yellow" />
            </div>
            <div className="text-right">
              <p className="text-[11px] text-white/45">Tujuan</p>
              <p className="text-sm font-bold">Surabaya</p>
            </div>
          </div>

          <div className="mt-5 space-y-3.5 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-inset ring-white/10">
            {[
              { label: "Picked Up", place: "Jakarta", done: true },
              { label: "In Transit", place: "Jakarta Transit Hub", done: true, active: true },
              { label: "Out for Delivery", place: "Surabaya Delivery Facility", done: false },
              { label: "Delivered", place: "Surabaya", done: false },
            ].map((event) => (
              <div key={event.label} className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ring-2 ${
                    event.done
                      ? "bg-brand-yellow text-ink ring-brand-yellow/30"
                      : "bg-transparent ring-white/20"
                  }`}
                  aria-hidden="true"
                >
                  {event.done ? <CheckCircle2 className="size-3" /> : null}
                </span>
                <div className="-mt-0.5">
                  <p
                    className={`text-[13px] font-semibold ${
                      event.active ? "text-brand-yellow" : event.done ? "text-white" : "text-white/40"
                    }`}
                  >
                    {event.label}
                  </p>
                  <p className="text-[11px] text-white/40">{event.place}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative z-10 -mt-4 ml-auto w-[88%] rotate-[-1.5deg] rounded-2xl border border-line bg-white p-4 shadow-float">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-ink">
            <Bot className="size-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink">
              SmartTrack AI <span className="ml-1 font-medium text-neutral-400">· ilustrasi jawaban</span>
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-neutral-700">
              “Paket kamu sedang dalam perjalanan menuju Surabaya. Estimasi tiba 3 hari lagi. Belum ada kendala
              yang tercatat.”
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <LandingNavbar />

      <main>
        {/* HERO */}
        <section className="relative isolate overflow-hidden bg-ink text-white">
          <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -right-40 -top-40 size-[560px] rounded-full bg-brand-red/20 blur-[120px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-48 left-1/4 size-[460px] rounded-full bg-brand-yellow/15 blur-[120px]"
            aria-hidden="true"
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:grid-cols-[1.06fr_0.94fr] lg:gap-10 lg:px-8 lg:pb-28 lg:pt-24">
            <div className="animate-enter-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white/75">
                <span className="size-1.5 rounded-full bg-brand-yellow" aria-hidden="true" />
                Prototype akademik · Studi kasus layanan logistik
              </div>

              <h1 className="mt-6 text-[40px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl lg:text-[68px]">
                Setiap paket,
                <br />
                <span className="text-gradient-yellow">jelas jejaknya.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
                Lacak pengiriman, tanyakan kondisi paket kepada asisten AI yang membaca data langsung dari
                database, dan ajukan keluhan tanpa harus menunggu balasan berjam-jam.
              </p>

              <div id="tracking" className="mt-8 max-w-xl scroll-mt-28">
                <TrackingForm
                  showDemoNumbers
                  demoNumbers={DEMO_TRACKING_NUMBERS}
                  inputId="hero-tracking-number"
                />
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/65">
                {[
                  { icon: ShieldCheck, label: "Data dari database, bukan karangan AI" },
                  { icon: Clock, label: "Info pengiriman tanpa antre" },
                  { icon: MessageSquare, label: "Keluhan terpantau statusnya" },
                ].map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-2">
                    <item.icon className="size-4 text-brand-yellow" aria-hidden="true" />
                    {item.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="animate-enter pb-8 lg:pb-0">
              <HeroPreview />
            </div>
          </div>

          <div className="relative border-t border-white/10 bg-white/[0.03]">
            <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/10 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
              {[
                { value: "7", label: "Status pengiriman terstruktur" },
                { value: "5", label: "Kategori keluhan pelanggan" },
                { value: "24/7", label: "Asisten AI berbasis data" },
                { value: "1", label: "Dasbor untuk melacak semuanya" },
              ].map((item) => (
                <div key={item.label} className="px-3 py-5 first:pl-0 sm:px-6 lg:py-6">
                  <p className="text-2xl font-extrabold tracking-tight text-brand-yellow sm:text-3xl">{item.value}</p>
                  <p className="mt-1 text-xs leading-snug text-white/55 sm:text-sm">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* LAYANAN */}
        <section id="layanan" className="scroll-mt-24 bg-canvas py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Layanan terintegrasi</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Satu tempat untuk melacak, bertanya, dan melapor.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted">
                Tiga fitur utama yang saling terhubung dalam satu akun: data pengiriman, asisten AI, dan
                pengelolaan keluhan.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {services.map((service) => (
                <article
                  key={service.title}
                  className="group flex flex-col rounded-3xl border border-line/80 bg-white p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:border-neutral-300 sm:p-7"
                >
                  <div className={`flex size-12 items-center justify-center rounded-2xl ${service.accent}`}>
                    <service.icon className="size-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 text-xl font-extrabold tracking-tight text-ink">{service.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">{service.description}</p>
                  <ul className="mt-5 space-y-2.5">
                    {service.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5 text-sm text-neutral-700">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CARA KERJA */}
        <section id="cara-kerja" className="scroll-mt-24 border-y border-line/70 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Cara kerja</p>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                  Dari nomor resi menjadi jawaban yang jelas.
                </h2>
              </div>
              <Link href="/tracking" className={buttonStyles({ variant: "secondary" })}>
                Mulai lacak sekarang
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((item, index) => (
                <div key={item.step} className="relative rounded-3xl bg-canvas p-6 ring-1 ring-line/70">
                  <div className="flex items-center justify-between">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-white text-ink shadow-soft ring-1 ring-line">
                      <item.icon className="size-5" aria-hidden="true" />
                    </div>
                    <span className="text-3xl font-black tracking-tight text-neutral-200">{item.step}</span>
                  </div>
                  <h3 className="mt-5 text-base font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                  {index < steps.length - 1 ? (
                    <ArrowRight
                      className="absolute -right-3.5 top-1/2 hidden size-5 -translate-y-1/2 text-neutral-300 lg:block"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AI */}
        <section id="ai" className="scroll-mt-24 bg-canvas py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-[32px] bg-ink px-5 py-12 text-white sm:px-10 sm:py-14 lg:px-14">
              <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
              <div
                className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand-yellow/20 blur-3xl"
                aria-hidden="true"
              />

              <div className="relative grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-brand-yellow/15 px-3.5 py-1.5 text-xs font-semibold text-brand-yellow ring-1 ring-inset ring-brand-yellow/25">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    SmartTrack AI Assistant
                  </span>
                  <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                    AI yang membaca data,
                    <span className="text-brand-yellow"> bukan mengarang.</span>
                  </h2>
                  <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/65">
                    Sebelum menjawab, backend mengambil data pengiriman yang boleh Anda akses dari Supabase.
                    Gemini hanya membantu memahami pertanyaan dan menyusun jawaban dari data tersebut.
                  </p>

                  <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                    {[
                      "Tidak mengarang lokasi paket",
                      "Tidak mengarang estimasi tiba",
                      "Tidak mengarang riwayat event",
                      "Menyarankan keluhan bila perlu",
                    ].map((rule) => (
                      <li key={rule} className="flex items-start gap-2.5 text-sm text-white/80">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-yellow" aria-hidden="true" />
                        {rule}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8 flex flex-col gap-2 sm:flex-row">
                    <Link href="/chat" className={buttonStyles({ variant: "yellow" })}>
                      Coba AI Assistant
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/login"
                      className={buttonStyles({
                        variant: "outline",
                        className: "ring-white/20 text-white hover:bg-white/10 hover:text-white",
                      })}
                    >
                      Masuk ke akun
                    </Link>
                  </div>
                </div>

                <div className="rounded-3xl bg-white p-5 shadow-float sm:p-6">
                  <div className="flex items-center justify-between border-b border-line pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-brand-yellow text-ink">
                        <Bot className="size-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-ink">SmartTrack AI</p>
                        <p className="text-[11px] text-neutral-500">Contoh percakapan</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      Terhubung ke data
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-3 text-sm leading-relaxed text-white">
                      Paket saya kapan sampai? Ada kendala tidak?
                    </div>
                    <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-canvas px-4 py-3 text-sm leading-relaxed text-neutral-700 ring-1 ring-line/70">
                      Paket Anda tercatat <span className="font-semibold text-ink">In Transit</span> menuju Surabaya.
                      Belum ada event Delivery Exception. Estimasi tiba sesuai data:{" "}
                      <span className="font-semibold text-ink">3 hari lagi</span>.
                    </div>
                    <div className="flex items-center gap-2 pl-1 pt-1 text-[11px] text-neutral-400">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Jawaban disusun dari data pengiriman di database.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-canvas pb-20 sm:pb-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-[32px] bg-brand-yellow px-6 py-10 sm:px-10 sm:py-12 lg:px-14">
              <div
                className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-white/30 blur-2xl"
                aria-hidden="true"
              />
              <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Mulai sekarang</p>
                  <h2 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
                    Siap melacak paket Anda?
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
                    Daftar untuk menyimpan daftar pengiriman, riwayat percakapan AI, dan keluhan Anda dalam satu
                    dashboard.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link href="/tracking" className={buttonStyles({ variant: "dark", size: "lg" })}>
                    <Route className="size-[18px]" aria-hidden="true" />
                    Lacak Paket
                  </Link>
                  <Link href="/register" className={buttonStyles({ variant: "secondary", size: "lg" })}>
                    <UserPlus className="size-[18px]" aria-hidden="true" />
                    Buat Akun
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink text-white">
        <div className="dhl-ribbon h-1 w-full" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_0.6fr_0.6fr]">
            <div>
              <Brand tone="light" />
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/55">
                Sistem informasi pelacakan paket dan layanan pelanggan berbasis AI untuk kebutuhan pembelajaran.
              </p>
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs leading-relaxed text-white/55">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-yellow" aria-hidden="true" />
                <p>
                  <span className="font-semibold text-white/80">Catatan akademik:</span> DHL SmartTrack AI adalah
                  prototype studi kasus, bukan aplikasi resmi atau sistem internal DHL. Seluruh data merupakan
                  data dummy.
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">Akses</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link href="/tracking" className="text-white/70 transition hover:text-brand-yellow">
                    Lacak Paket
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="text-white/70 transition hover:text-brand-yellow">
                    Masuk
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="text-white/70 transition hover:text-brand-yellow">
                    Daftar
                  </Link>
                </li>
                <li>
                  <Link href="/chat" className="text-white/70 transition hover:text-brand-yellow">
                    AI Assistant
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">Jelajahi</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a href="#layanan" className="text-white/70 transition hover:text-brand-yellow">
                    Layanan
                  </a>
                </li>
                <li>
                  <a href="#cara-kerja" className="text-white/70 transition hover:text-brand-yellow">
                    Cara Kerja
                  </a>
                </li>
                <li>
                  <a href="#ai" className="text-white/70 transition hover:text-brand-yellow">
                    AI Assistant
                  </a>
                </li>
                <li>
                  <a href="#tracking" className="text-white/70 transition hover:text-brand-yellow">
                    Cek Resi
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 DHL SmartTrack AI · Prototype akademik.</p>
            <p className="inline-flex items-center gap-1.5">
              <MessageSquare className="size-3.5" aria-hidden="true" />
              Dibangun dengan Next.js, Supabase, dan Gemini API.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
