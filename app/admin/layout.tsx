import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { requireAdmin } from "@/lib/auth";

// Seluruh halaman admin bergantung pada session dan role pengguna.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAdmin("/admin");

  return (
    <AppShell role="admin" user={{ full_name: user.full_name, email: user.email }}>
      {children}
    </AppShell>
  );
}
