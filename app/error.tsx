"use client";

import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Brand } from "@/components/Brand";
import { Button, buttonStyles } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Terjadi error pada halaman:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-16">
      <Brand />
      <div className="mt-10 w-full max-w-lg rounded-3xl border border-line bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-brand-red">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">Terjadi kendala saat memuat halaman</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Data tidak dapat diambil dari server. Periksa koneksi Anda atau coba beberapa saat lagi. Tidak ada data
          yang ditampilkan secara palsu ketika terjadi gangguan.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Button onClick={reset} variant="primary">
            <RotateCcw className="size-4" aria-hidden="true" />
            Coba lagi
          </Button>
          <Link href="/" className={buttonStyles({ variant: "secondary" })}>
            <Home className="size-4" aria-hidden="true" />
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
