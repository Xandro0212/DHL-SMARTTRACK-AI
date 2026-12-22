import { ArrowLeft, PackageSearch } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { buttonStyles } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-16">
      <Brand />
      <div className="mt-10 w-full max-w-lg rounded-3xl border border-line bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-yellow/25 text-amber-800">
          <PackageSearch className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">Error 404</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Alamat yang Anda buka tidak tersedia, sudah dipindahkan, atau Anda tidak memiliki akses ke data ini.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className={buttonStyles({ variant: "primary" })}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke beranda
          </Link>
          <Link href="/tracking" className={buttonStyles({ variant: "secondary" })}>
            Lacak paket
          </Link>
        </div>
      </div>
    </main>
  );
}
