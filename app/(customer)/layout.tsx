import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { requireCustomer } from "@/lib/auth";

// Semua halaman customer bergantung pada session cookie dan data pengguna,
// sehingga tidak boleh di-prerender secara statis.
export const dynamic = "force-dynamic";

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  const { user } = await requireCustomer("/dashboard");

  return (
    <AppShell role="customer" user={{ full_name: user.full_name, email: user.email }}>
      {children}
    </AppShell>
  );
}
