export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-6" aria-label="Memuat konten" role="status">
      <div className="space-y-3">
        <div className="h-3 w-28 rounded-full bg-neutral-200" />
        <div className="h-8 w-64 max-w-full rounded-lg bg-neutral-200" />
        <div className="h-4 w-full max-w-xl rounded bg-neutral-200/80" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-36 rounded-2xl border border-line/70 bg-white p-5">
            <div className="size-11 rounded-xl bg-neutral-200" />
            <div className="mt-5 h-3 w-24 rounded bg-neutral-200" />
            <div className="mt-2.5 h-7 w-14 rounded bg-neutral-200" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line/70 bg-white">
        <div className="flex items-center justify-between border-b border-line/70 px-6 py-4">
          <div className="h-4 w-40 rounded bg-neutral-200" />
          <div className="h-4 w-20 rounded bg-neutral-200" />
        </div>
        <div className="divide-y divide-line/60">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-6 py-5">
              <div className="size-11 shrink-0 rounded-xl bg-neutral-200" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-36 rounded bg-neutral-200" />
                <div className="h-3 w-48 rounded bg-neutral-200/80" />
              </div>
              <div className="hidden h-6 w-24 rounded-full bg-neutral-200 sm:block" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Memuat konten…</span>
    </div>
  );
}
