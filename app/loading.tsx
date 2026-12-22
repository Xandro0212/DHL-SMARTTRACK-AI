import { Loader2 } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted">
      <Loader2 className="size-6 animate-spin text-brand-red" aria-hidden="true" />
      <p className="text-sm font-medium">Memuat halaman…</p>
    </div>
  );
}
