# IMPLEMENTATION PLAN — DHL SmartTrack AI

Dokumen ini mencatat rencana, urutan pengerjaan, hasil per fase, dan pekerjaan yang tersisa. Status dibedakan secara ketat:

- **Selesai (kode + verifikasi lokal):** sudah diimplementasikan dan lulus typecheck/lint/unit test/build atau smoke test tanpa kredensial.
- **Selesai (kode) — perlu uji live:** kode lengkap tetapi membutuhkan Supabase/Gemini nyata untuk diverifikasi end-to-end.
- **Belum dikerjakan:** di luar lingkungan ini atau membutuhkan tindakan pengguna (mis. deploy Vercel, push GitHub).

---

## 1. Analisis PRD

### Kebutuhan utama
1. Aplikasi web responsif dengan identitas visual DHL-inspired (kuning, merah, gelap, latar terang, Inter).
2. Autentikasi Supabase dengan dua role: customer dan admin/CS.
3. Tracking paket publik + halaman paket customer dengan timeline dari database.
4. SmartTrack AI Assistant memakai Gemini API nyata, **grounded** pada data Supabase, tidak mengarang informasi.
5. Manajemen keluhan dua sisi (customer membuat & memantau; admin menanggapi & mengubah status).
6. Manajemen pengiriman dan tracking event oleh admin.
7. Dashboard analytics dari data nyata, bukan angka statis.
8. Keamanan: RLS, validasi server, service role & Gemini key hanya di server, pembatasan akses per role.
9. Dokumentasi lengkap dan dapat dijalankan dengan `npm run dev`.

### Keputusan arsitektur
| Keputusan | Alasan |
|---|---|
| Next.js App Router + Route Handlers | Sesuai PRD; server components untuk data fetching aman, route handlers untuk API & mutasi. |
| `@supabase/ssr` cookie-based auth | Standar Supabase untuk Next.js App Router; session dapat diverifikasi di server. |
| `proxy.ts` (Next 16) + layout guard + API guard + RLS | Defense in depth; proxy hanya optimistic check. |
| Service role hanya untuk tracking publik & chat | Anon tidak punya akses tabel; lookup publik perlu bypass terkontrol lalu disanitasi. Operasi admin tetap memakai session + RLS. |
| Service role untuk insert jawaban assistant | Mencegah client memalsukan jawaban AI; policy insert user dibatasi `sender='user'`. |
| Gemini via `@google/genai` server-only | SDK resmi; API key tidak pernah ke client. |
| Konteks AI berupa JSON terbatas | Grounding ketat, tanpa PII, tidak ada SQL bebas. |
| Chart SVG/CSS kustom | Bundle lebih kecil, tidak perlu library tambahan. |
| Unit test `node:test` + `tsx` | Menguji logika validasi & util tanpa framework berat. |
| `cacheComponents` tidak diaktifkan | Aplikasi padat session/cookie dinamis; mode standar lebih sederhana dan terverifikasi. |
| `cookies()` dipanggil sebelum cek env | Mencegah route ber-session di-prerender statis saat build tanpa env (bug yang ditemukan & diperbaiki). |

### Kebutuhan environment variables
| Variabel | Dipakai di | Catatan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client/server Supabase | Publik |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client/server Supabase | Publik, dilindungi RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | `lib/supabase/admin.ts` | Server-only, bypass RLS |
| `GEMINI_API_KEY` | `lib/env.ts` → `lib/gemini.ts` | Server-only |
| `GEMINI_MODEL` (opsional) | `lib/env.ts` | Default `gemini-3.5-flash-lite` (cepat) |
| `GEMINI_FALLBACK_MODEL` (opsional) | `lib/env.ts` | Default `gemini-3.5-flash` saat model utama sibuk/timeout |

### Kebutuhan akun layanan eksternal
- Project Supabase (URL, anon key, service role key) + menjalankan migration & seed.
- Google AI Studio API key dengan akses model Gemini.
- Repository GitHub + akun Vercel (untuk deployment; belum dilakukan).

---

## 2. Rencana per Fase

| Fase | Pekerjaan | Prioritas | Status |
|---|---|---|---|
| 1 | Setup project, struktur folder, dependency, konfigurasi env & Supabase | Critical | **Selesai** — scaffold Next 16.5, Tailwind v4, dependency, env validation, folder `app/components/lib/hooks/types/public/supabase/docs`, `docs/PRD.md`, `AGENTS.md`, `.env.example`, build lulus. |
| 2 | UI/UX & routing | High | **Selesai (kode + build)** — landing, auth, tracking, dashboard customer, shipments, chat, complaints, profile, admin dashboard/shipments/events/complaints/reports, komponen UI, responsive sidebar/drawer, loading/empty/error states. Verifikasi visual di browser belum dilakukan. |
| 3 | Database, autentikasi, role management, RLS | Critical | **Selesai (kode) — perlu uji live** — migration 5 tabel + index + fungsi + trigger + RLS, seed 3 akun/24 shipment/129 event/9 keluhan, auth routes & forms, proxy, guard layout/API. |
| 4 | Tracking system & shipment management | Critical | **Selesai (kode) — perlu uji live** — tracking publik tersanitasi, API tracking, detail customer, CRUD shipment admin, validasi relasi hapus, manajemen event + sinkronisasi status. |
| 5 | Complaint management | High | **Selesai (kode) — perlu uji live** — form keluhan, daftar & detail customer, filter status, admin list/filter, update status & tanggapan, aturan tanggapan wajib. |
| 6 | Gemini AI chatbot | Critical | **Selesai (kode) — perlu uji live** — `lib/gemini.ts`, `lib/chat-context.ts`, `/api/chat` (GET/POST/DELETE), halaman chat, konteks paket, saran pertanyaan, riwayat, rate limit, error jelas. Evaluasi 12 skenario belum dijalankan. |
| 7 | Dashboard & analytics | High | **Selesai (kode + build) — perlu uji live** — KPI dari database, chart status/keluhan/tren, laporan, ekspor CSV. |
| 8 | Testing, bug fix, deployment | Critical | **Sebagian besar selesai** — typecheck, lint, 20 unit test, 26 uji SQL, build, 28 pengujian live Supabase+Gemini, perbaikan bug live, dan push GitHub selesai. Sisa: 11 skenario AI, POST/PATCH keluhan live, register email baru, uji browser, deploy Vercel. |

---

## 3. Rincian Hasil per Fase

### Fase 1 — Setup
- Scaffold Next.js 16.5.3 + TypeScript strict + Tailwind v4 via `@tailwindcss/turbopack`.
- Dependency: `@supabase/ssr`, `@supabase/supabase-js`, `@google/genai`, `lucide-react`, `zod`, `clsx`, `tailwind-merge`, `server-only`; dev: `tsx`.
- `next.config.ts`: security headers, tanpa `poweredByHeader`, loader CSS Tailwind.
- `.gitignore`: `.env*` di-ignore kecuali `.env.example`.
- `lib/supabase/config.ts` dan `lib/env.ts` untuk validasi environment.
- Dokumentasi awal: `docs/PRD.md`, `docs/DATABASE.md`, `docs/IMPLEMENTATION_PLAN.md`, `AGENTS.md`, `README.md`.

### Fase 2 — UI/UX & Routing
- Design system: `Button`, `Badge`, `Card`, `Alert`, `EmptyState`, `Pagination`, `ToastProvider`, `ConfirmDialog`, `Brand`, `PageHeader`, `StatCard`, `LoadingSkeleton`, `lib/styles.ts`.
- Halaman publik: `/`, `/login`, `/register`, `/tracking`.
- Halaman customer: `/dashboard`, `/shipments`, `/shipments/[id]`, `/chat`, `/complaints`, `/complaints/new`, `/complaints/[id]`, `/profile`.
- Halaman admin: `/admin`, `/admin/shipments`, `/admin/shipments/new`, `/admin/shipments/[id]`, `/admin/tracking`, `/admin/complaints`, `/admin/complaints/[id]`, `/admin/reports`.
- Responsive: sidebar desktop 272px, topbar + drawer mobile, tabel dengan scroll horizontal, grid adaptif.
- Loading/empty/error: `app/loading.tsx`, `app/(customer)/loading.tsx`, `app/admin/loading.tsx`, `app/error.tsx`, `app/not-found.tsx`, `EmptyState` di daftar, alert di form.

### Fase 3 — Database, Auth, RLS
- File: `supabase/migrations/20261222000000_init_smarttrack.sql`, `supabase/seed.sql`.
- Trigger profil otomatis, proteksi role/email, `updated_at`, `is_admin()`.
- Auth API: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/auth/callback`.
- Halaman login/register dengan validasi, show/hide password, strength indicator, state konfirmasi email.
- `proxy.ts` refresh session + redirect optimistic; layout `requireCustomer`/`requireAdmin`; `requireApiAuth` untuk API; RLS untuk database.
- Logout, redirect berdasarkan role, `safeNextPath` mencegah open redirect.

### Fase 4 — Tracking & Shipment
- `lib/tracking.ts`: lookup via service role, penyamaran nama, pemisahan data publik vs pemilik/admin.
- `/api/tracking/[trackingNumber]` + halaman `/tracking` (form, resi demo, hasil, timeline).
- Dashboard customer & My Shipments (search, filter, pagination).
- API admin shipments: list/create/detail/update/delete; event awal otomatis; rollback bila gagal; event otomatis saat status berubah; validasi relasi hapus (409).
- API events: POST `/api/admin/shipments/[id]/events`, PATCH/DELETE `/api/admin/events/[id]`; `syncShipmentStatus()`.
- UI admin: tabel shipments, form create/edit, `EventManager` dengan modal tambah/edit & konfirmasi hapus, halaman `/admin/tracking`.

### Fase 5 — Complaint Management
- API `/api/complaints` GET/POST; `app/api/admin/complaints` GET; `app/api/admin/complaints/[id]` GET/PATCH.
- Customer: form dengan pilihan paket, 5 kategori, validasi, pencegahan duplikat aktif, daftar dengan filter status, detail dengan stepper status & tanggapan admin.
- Admin: daftar dengan search/kategori/status/pagination, detail, form tanggapan dengan validasi wajib untuk Resolved/Closed.

### Fase 6 — Gemini AI
- `lib/gemini.ts`: system instruction PRD + 8 aturan tambahan, temperature 0.2, maxOutputTokens 2048, pemetaan error (429, auth, model tidak ditemukan, umum).
- `lib/chat-context.ts`: deteksi resi, konteks paket milik pengguna, lookup resi publik, maks. 5 paket, 10 event/paket, riwayat 12 pesan, tanpa PII.
- `app/api/chat/route.ts`: GET riwayat, POST chat, DELETE riwayat; guard customer; rate limit 20/menit; simpan pesan user sebelum AI, jawaban assistant via service role.
- `components/chat/ChatClient.tsx` + `app/(customer)/chat/page.tsx`: bubble, indikator mengetik, saran pertanyaan, pemilih konteks, panel samping, hapus riwayat, error state.
- `lib/rate-limit.ts`: sliding window in-memory.

### Fase 7 — Dashboard & Analytics
- `lib/analytics.ts`: agregasi status, kategori, bulanan (Asia/Jakarta), metrik turunan.
- `/api/admin/analytics`, `/api/admin/reports/export` (CSV aman formula injection, BOM UTF-8).
- `components/admin/Charts.tsx`: `StatusBarChart`, `DonutChart`, `MonthlyTrendChart`.
- `/admin` dan `/admin/reports` dengan data nyata.

### Fase 8 — Testing & Deployment
Sudah:
- `npm run typecheck` lulus.
- `npm run lint` lulus.
- `npm test`: 20/20 lulus.
- `npm run test:sql`: 26/26 pemeriksaan SQL lulus di PGlite (migration, seed, idempotensi, RLS, trigger, relasi).
- `npm run build` sukses; route customer/admin dinamis.
- Smoke test HTTP produksi lokal tanpa env: halaman publik 200; halaman protected redirect ke login konfigurasi; API 503 JSON (format resi salah → 400; halaman tidak ada → 404).
- **Live Supabase + Gemini (22 Des 2026):** `npm run db:setup` berhasil (profiles 3, shipments 24, events 129, complaints 9, RLS 5/5); **28/28 pengujian live lulus** pada build produksi lokal (auth customer/admin, tracking publik & owner, otorisasi 403/404 tanpa kebocoran data, dashboard, analytics, CSV, create/event/delete shipment, proteksi 409, chat Gemini status valid + resi tidak ditemukan, riwayat chat simpan/hapus).
- Repositori GitHub: https://github.com/Xandro0212/DHL-SMARTTRACK-AI (branch `main`).
- Bug live yang ditemukan & diperbaiki: URL Supabase, model Gemini tidak tersedia di v1, fallback model + timeout, riwayat chat dengan pesan gagal, konteks waktu UTC → WIB. Lihat `docs/DEVELOPMENT_LOG.md`.

Belum:
- 11 dari 13 skenario evaluasi AI di `docs/AI_EVALUATION.md` belum dijalankan live (baru AI-01 & AI-06).
- Submit keluhan (POST `/api/complaints`) dan update keluhan admin (PATCH `/api/admin/complaints/[id]`) belum diuji live (RLS/validasi sudah lulus di PGlite).
- Registrasi akun dengan email baru belum diuji live (email duplikat sudah → 409).
- Uji browser lintas perangkat / screenshot.
- Deploy Vercel (`docs/DEPLOYMENT.md`).

---

## 4. Pekerjaan Tersisa Setelah Kredensial Tersedia

1. Isi `.env.local` dengan URL, anon key, service role key, Gemini key.
2. Jalankan migration dan seed di Supabase.
3. Atur Site URL & Redirect URL Supabase.
4. `npm run dev`, lalu jalankan checklist `docs/TESTING.md` dan `docs/AI_EVALUATION.md`.
5. Perbaiki bug live yang ditemukan; perbarui status di dokumen.
6. Push ke GitHub, deploy Vercel, ulangi pengujian di domain produksi.
7. (Opsional) tambah CI GitHub Actions, rate limit berbasis Redis, notifikasi email, reset password, dan pengukuran KPI dengan pengguna nyata.

---

## 5. Prompt Pengembangan

Prompt yang digunakan mengikuti bagian Master Prompt dan Prompt 1–8 pada PRD. Catatan penggunaan dan hasilnya ada di `docs/DEVELOPMENT_LOG.md`.
