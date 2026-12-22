import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn, buildQueryString } from "@/lib/utils";

function getPageItems(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => pages.add(page));

  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const items: (number | "ellipsis")[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous > 1) items.push("ellipsis");
    items.push(page);
    previous = page;
  }
  return items;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  basePath,
  params = {},
  itemLabel = "data",
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  basePath: string;
  params?: Record<string, string | number | undefined | null>;
  itemLabel?: string;
}) {
  if (totalItems <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const hrefFor = (target: number) =>
    `${basePath}${buildQueryString({ ...params, page: target > 1 ? target : undefined })}`;

  return (
    <div className="flex flex-col gap-3 border-t border-line/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="text-xs text-muted sm:text-sm">
        Halaman <span className="font-semibold text-ink">{page}</span> dari{" "}
        <span className="font-semibold text-ink">{safeTotalPages}</span>
        <span className="hidden sm:inline"> · {totalItems} {itemLabel}</span>
      </p>

      <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
        {page > 1 ? (
          <Link
            href={hrefFor(page - 1)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-300" aria-hidden="true">
            <ChevronLeft className="size-4" />
          </span>
        )}

        {getPageItems(page, safeTotalPages).map((item, index) =>
          item === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="px-1.5 text-sm text-neutral-400">
              …
            </span>
          ) : (
            <Link
              key={item}
              href={hrefFor(item)}
              aria-current={item === page ? "page" : undefined}
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-lg text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30",
                item === page
                  ? "bg-ink text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-ink",
              )}
            >
              {item}
            </Link>
          ),
        )}

        {page < safeTotalPages ? (
          <Link
            href={hrefFor(page + 1)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
            aria-label="Halaman berikutnya"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-300" aria-hidden="true">
            <ChevronRight className="size-4" />
          </span>
        )}
      </nav>
    </div>
  );
}
