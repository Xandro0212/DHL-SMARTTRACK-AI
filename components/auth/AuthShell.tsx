import { ArrowLeft, Bot, ClipboardList, PackageSearch, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/Brand";

const highlights = [
  {
    icon: PackageSearch,
    title: "Lacak semua pengiriman",
    description: "Status, lokasi terakhir, estimasi tiba, dan timeline dalam satu halaman.",
  },
  {
    icon: Bot,
    title: "Tanya SmartTrack AI",
    description: "Jawaban disusun dari data pengiriman di database, bukan tebakan.",
  },
  {
    icon: ClipboardList,
    title: "Kelola keluhan dengan rapi",
    description: "Ajukan laporan, pantau status, dan baca tanggapan Customer Service.",
  },
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[0.94fr_1.06fr]">
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14">
        <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -left-24 top-1/3 size-96 rounded-full bg-brand-red/25 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -right-20 size-[420px] rounded-full bg-brand-yellow/20 blur-[120px]"
          aria-hidden="true"
        />

        <div className="relative">
          <Brand tone="light" />
        </div>

        <div className="relative my-12 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white/70">
            <span className="size-1.5 rounded-full bg-brand-yellow" aria-hidden="true" />
            SmartTrack Platform
          </div>
          <h1 className="mt-6 text-[44px] font-extrabold leading-[1.06] tracking-[-0.03em] xl:text-5xl">
            Pantau setiap paket
            <br />
            <span className="text-brand-yellow">tanpa menebak.</span>
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/60">
            Masuk untuk melihat daftar pengiriman Anda, berkonsultasi dengan asisten AI, dan memantau keluhan
            dalam satu dashboard.
          </p>

          <ul className="mt-9 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-brand-yellow ring-1 ring-inset ring-white/10">
                  <item.icon className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/50">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-xs leading-relaxed text-white/50">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-yellow" aria-hidden="true" />
          <p>
            <span className="font-semibold text-white/75">Prototype akademik.</span> Bukan aplikasi resmi atau
            sistem internal DHL. Semua data yang digunakan adalah data dummy.
          </p>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
          <Brand />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Beranda
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-8 sm:py-10">
          <div className="w-full max-w-[440px] animate-enter-up">{children}</div>
        </div>

        <div className="flex flex-col items-center gap-1 px-4 pb-6 text-center text-xs text-neutral-500 sm:flex-row sm:justify-center sm:gap-3">
          <span>© 2026 DHL SmartTrack AI</span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <Link href="/" className="font-medium transition hover:text-brand-red">
            Kembali ke beranda
          </Link>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <Link href="/tracking" className="font-medium transition hover:text-brand-red">
            Lacak tanpa login
          </Link>
        </div>
      </main>
    </div>
  );
}
