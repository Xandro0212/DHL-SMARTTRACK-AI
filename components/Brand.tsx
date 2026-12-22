import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Wordmark DHL SmartTrack AI.
 * Ini adalah wordmark teks untuk keperluan prototype akademik, bukan logo resmi DHL.
 */
export function Brand({
  href = "/",
  tone = "dark",
  compact = false,
  className,
  onClick,
}: {
  href?: string;
  /** "dark" = teks gelap untuk latar terang; "light" = teks putih untuk latar gelap. */
  tone?: "dark" | "light";
  compact?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="DHL SmartTrack AI — beranda"
      className={cn("group inline-flex items-center gap-2.5 focus-visible:outline-none", className)}
    >
      <span className="relative inline-flex h-9 select-none items-center overflow-hidden rounded-lg bg-brand-yellow pl-2.5 pr-3 shadow-sm ring-1 ring-black/5">
        <span className="text-[19px] font-black italic leading-none tracking-[-0.06em] text-brand-red">
          DHL
        </span>
        <span className="ml-1.5 flex flex-col gap-[3px]" aria-hidden="true">
          <span className="block h-[2.5px] w-3 rounded-full bg-brand-red" />
          <span className="block h-[2.5px] w-2 rounded-full bg-brand-red" />
          <span className="block h-[2.5px] w-1 rounded-full bg-brand-red" />
        </span>
      </span>
      {!compact ? (
        <span
          className={cn(
            "flex flex-col leading-none",
            tone === "light" ? "text-white" : "text-ink",
          )}
        >
          <span className="text-[15px] font-extrabold tracking-tight">
            SmartTrack <span className="text-brand-red">AI</span>
          </span>
          <span
            className={cn(
              "mt-1 text-[9px] font-semibold uppercase tracking-[0.2em]",
              tone === "light" ? "text-white/50" : "text-neutral-400",
            )}
          >
            Smart Logistics
          </span>
        </span>
      ) : null}
    </Link>
  );
}
