import { ArrowLeft, LogIn } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { buttonStyles } from "@/components/ui/Button";

export function TrackingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur-xl">
      <div className="dhl-ribbon h-1 w-full" aria-hidden="true" />
      <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Brand />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Navigasi halaman tracking">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Beranda</span>
          </Link>
          <Link href="/login" className={buttonStyles({ variant: "secondary", size: "sm", className: "h-9" })}>
            <LogIn className="size-4" aria-hidden="true" />
            Masuk
          </Link>
          <Link href="/register" className={buttonStyles({ variant: "primary", size: "sm", className: "hidden h-9 sm:inline-flex" })}>
            Daftar
          </Link>
        </nav>
      </div>
    </header>
  );
}
