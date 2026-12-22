"use client";

import {
  Bot,
  ChartColumn,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  PackageSearch,
  Route,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/Brand";
import { useToast } from "@/components/ui/ToastProvider";
import type { UserRole } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

const customerNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/shipments", label: "My Shipments", icon: Package },
  { href: "/chat", label: "AI Assistant", icon: Bot },
  { href: "/complaints", label: "My Complaints", icon: ClipboardList },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const adminNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/shipments", label: "Shipments", icon: Package },
  { href: "/admin/tracking", label: "Tracking Events", icon: Route },
  { href: "/admin/complaints", label: "Complaints", icon: ClipboardList },
  { href: "/admin/reports", label: "Reports", icon: ChartColumn },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppShell({
  role,
  user,
  children,
}: {
  role: UserRole;
  user: { full_name: string; email: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = role === "admin" ? adminNav : customerNav;
  const isAdmin = role === "admin";
  const homeHref = isAdmin ? "/admin" : "/dashboard";

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout gagal");
      toast({ title: "Anda telah keluar", description: "Sampai jumpa kembali!", variant: "success" });
      router.replace("/login");
      router.refresh();
    } catch {
      toast({
        title: "Gagal keluar",
        description: "Periksa koneksi Anda lalu coba lagi.",
        variant: "error",
      });
      setLoggingOut(false);
    }
  };

  const sidebarContent = (onNavigate?: () => void) => (
    <div className="relative flex h-full flex-col overflow-hidden bg-ink text-white">
      <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -left-16 bottom-10 size-56 rounded-full bg-brand-yellow/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex h-[72px] shrink-0 items-center border-b border-white/10 px-5">
        <Brand href={homeHref} tone="light" onClick={onNavigate} />
      </div>
      <div className="dhl-ribbon relative h-1 w-full shrink-0" aria-hidden="true" />

      <div className="relative flex-1 overflow-y-auto px-4 py-6 scrollbar-thin">
        <div className="mb-3 flex items-center justify-between px-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
            {isAdmin ? "Menu Admin / CS" : "Menu Customer"}
          </p>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              isAdmin ? "bg-brand-yellow/20 text-brand-yellow" : "bg-white/10 text-white/60",
            )}
          >
            {isAdmin ? "Admin" : "Customer"}
          </span>
        </div>

        <nav className="space-y-1" aria-label={isAdmin ? "Navigasi admin" : "Navigasi customer"}>
          {navItems.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow/60",
                  active
                    ? "bg-brand-yellow text-ink shadow-[0_8px_24px_-10px_rgba(255,204,0,0.6)]"
                    : "text-white/60 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                <item.icon
                  className={cn(
                    "size-[18px] shrink-0",
                    active ? "text-ink" : "text-white/45 transition group-hover:text-brand-yellow",
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="my-6 h-px bg-white/10" aria-hidden="true" />

        <Link
          href="/tracking"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-white/60 transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow/60"
        >
          <PackageSearch className="size-[18px] text-white/45" aria-hidden="true" />
          Lacak Paket
        </Link>

        {!isAdmin ? (
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-4">
            <div className="flex items-center gap-2 text-brand-yellow">
              <Bot className="size-4" aria-hidden="true" />
              <p className="text-xs font-bold">Butuh bantuan cepat?</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-white/50">
              Tanyakan kondisi paket Anda kepada SmartTrack AI Assistant kapan saja.
            </p>
            <Link
              href="/chat"
              onClick={onNavigate}
              className="mt-3 inline-flex text-xs font-bold text-brand-yellow underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow/60"
            >
              Buka AI Assistant →
            </Link>
          </div>
        ) : null}
      </div>

      <div className="relative shrink-0 border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-sm font-extrabold text-ink">
            {initials(user.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{user.full_name}</p>
            <p className="truncate text-xs text-white/45">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow/60 disabled:opacity-60"
        >
          {loggingOut ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          {loggingOut ? "Keluar…" : "Keluar"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] lg:block">
        {sidebarContent()}
      </aside>

      {/* Topbar mobile */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-white/95 backdrop-blur-xl lg:hidden">
        <div className="dhl-ribbon h-1 w-full" aria-hidden="true" />
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-10 items-center justify-center rounded-xl text-ink transition hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
            aria-controls="mobile-sidebar"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <Brand href={homeHref} compact />
          <div className="flex size-10 items-center justify-center rounded-xl bg-brand-yellow text-sm font-extrabold text-ink">
            {initials(user.full_name)}
          </div>
        </div>
      </header>

      {/* Drawer mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <button
            type="button"
            className="absolute inset-0 h-full w-full cursor-default bg-ink/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu navigasi"
          />
          <aside
            id="mobile-sidebar"
            className="absolute inset-y-0 left-0 w-[290px] max-w-[86vw] animate-enter shadow-float"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 inline-flex size-9 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow/60"
              aria-label="Tutup menu"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            {sidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Konten */}
      <div className="lg:pl-[272px]">
        <main className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-[1360px] px-4 pb-6 text-center text-[11px] text-neutral-400 sm:px-6 lg:px-8">
          DHL SmartTrack AI · Prototype akademik studi kasus DHL · Data dummy
        </footer>
      </div>
    </div>
  );
}
