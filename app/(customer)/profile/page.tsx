import type { Metadata } from "next";
import { CalendarDays, ClipboardList, Lock, Package, ShieldCheck } from "lucide-react";
import { PasswordForm, ProfileNameForm } from "@/components/profile/ProfileForms";
import { RoleBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireCustomer } from "@/lib/auth";
import { formatDate, initials } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Profile",
  description: "Kelola nama lengkap dan password akun DHL SmartTrack AI Anda.",
};

export default async function ProfilePage() {
  const { user, supabase } = await requireCustomer("/profile");

  const [shipmentsCount, complaintsCount] = await Promise.all([
    supabase.from("shipments").select("id", { count: "exact", head: true }).eq("customer_id", user.id),
    supabase.from("complaints").select("id", { count: "exact", head: true }).eq("customer_id", user.id),
  ]);

  const totalShipments = shipmentsCount.count ?? 0;
  const totalComplaints = complaintsCount.count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer"
        title="Profile"
        description="Perbarui informasi akun dan jaga keamanan password Anda."
      />

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="dhl-ribbon h-1.5 w-full" aria-hidden="true" />
            <div className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand-yellow text-xl font-black text-ink shadow-sm">
                  {initials(user.full_name)}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold tracking-tight text-ink">{user.full_name}</h2>
                  <p className="truncate text-sm text-muted">{user.email}</p>
                  <div className="mt-2">
                    <RoleBadge role={user.role} />
                  </div>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-canvas p-3.5 ring-1 ring-line/60">
                  <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                    <Package className="size-3.5" aria-hidden="true" />
                    Total paket
                  </dt>
                  <dd className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                    {totalShipments}
                  </dd>
                </div>
                <div className="rounded-xl bg-canvas p-3.5 ring-1 ring-line/60">
                  <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                    <ClipboardList className="size-3.5" aria-hidden="true" />
                    Total keluhan
                  </dt>
                  <dd className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                    {totalComplaints}
                  </dd>
                </div>
              </dl>

              <p className="mt-5 inline-flex items-center gap-2 text-xs text-neutral-500">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Bergabung sejak {formatDate(user.created_at)}
              </p>
            </div>
          </Card>

          <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-card">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ShieldCheck className="size-[18px]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">Keamanan akun</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Role dan email akun hanya dapat diubah oleh admin. Password disimpan dan diverifikasi oleh
                  Supabase Authentication, bukan di database aplikasi.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Informasi pribadi"
              description="Nama ini ditampilkan pada dashboard dan komunikasi terkait keluhan."
            />
            <div className="p-5 sm:p-6">
              <ProfileNameForm initialName={user.full_name} email={user.email} />
            </div>
          </Card>

          <Card>
            <CardHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <Lock className="size-4 text-neutral-500" aria-hidden="true" />
                  Ubah password
                </span>
              }
              description="Masukkan password saat ini untuk memverifikasi perubahan."
            />
            <div className="p-5 sm:p-6">
              <PasswordForm />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
