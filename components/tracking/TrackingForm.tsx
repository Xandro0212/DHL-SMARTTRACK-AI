"use client";

import { ArrowRight, PackageSearch } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TRACKING_NUMBER_REGEX } from "@/lib/constants";
import { cn, normalizeTrackingNumber } from "@/lib/utils";

export function TrackingForm({
  defaultValue = "",
  showDemoNumbers = false,
  demoNumbers = [],
  size = "lg",
  className,
  inputId = "tracking-number",
  autoFocus = false,
}: {
  defaultValue?: string;
  showDemoNumbers?: boolean;
  demoNumbers?: readonly string[];
  size?: "md" | "lg";
  className?: string;
  inputId?: string;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const goToTracking = (raw: string) => {
    const normalized = normalizeTrackingNumber(raw);
    if (!normalized) {
      setError("Masukkan nomor resi terlebih dahulu.");
      return;
    }
    if (!TRACKING_NUMBER_REGEX.test(normalized)) {
      setError("Format resi tidak valid. Gunakan format seperti DHL123456789.");
      return;
    }
    setError(null);
    setValue(normalized);
    startTransition(() => {
      router.push(`/tracking?number=${encodeURIComponent(normalized)}`);
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    goToTracking(value);
  };

  return (
    <div className={cn("w-full", className)}>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={inputId} className="sr-only">
          Nomor resi paket
        </label>
        <div
          className={cn(
            "flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-float ring-1 ring-black/5 sm:flex-row sm:items-center",
            size === "md" && "rounded-xl",
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-2.5">
            <PackageSearch className="size-5 shrink-0 text-neutral-400" aria-hidden="true" />
            <input
              id={inputId}
              name="tracking_number"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Masukkan nomor resi, mis. DHL123456789"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              autoFocus={autoFocus}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${inputId}-error` : undefined}
              className={cn(
                "h-11 w-full min-w-0 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-neutral-400",
                size === "md" && "h-10 text-sm",
              )}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size={size === "lg" ? "lg" : "md"}
            loading={isPending}
            className="sm:min-w-[132px]"
          >
            {isPending ? "Mencari…" : "Lacak Paket"}
            {!isPending ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
          </Button>
        </div>
        {error ? (
          <p id={`${inputId}-error`} role="alert" className="mt-2 pl-1 text-sm font-medium text-brand-red">
            {error}
          </p>
        ) : null}
      </form>

      {showDemoNumbers && demoNumbers.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-neutral-500">Coba nomor demo:</span>
          {demoNumbers.map((number) => (
            <button
              key={number}
              type="button"
              onClick={() => goToTracking(number)}
              disabled={isPending}
              className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-neutral-700 transition hover:border-brand-red/30 hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:opacity-50"
            >
              {number}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
