# DHL SmartTrack AI

Prototype akademik **sistem informasi pelacakan paket dan layanan pelanggan berbasis AI** untuk studi kasus DHL. Aplikasi ini menggabungkan tracking pengiriman, asisten AI yang menjawab berdasarkan data database, pengelolaan keluhan, dan dashboard admin dalam satu platform web responsif.

> **Catatan akademik:** Ini bukan aplikasi resmi atau sistem internal DHL dan tidak terhubung ke operasional DHL. Seluruh data adalah data dummy untuk demonstrasi.

---

## Daftar Isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Quick Start](#quick-start)
- [Akun Demo & Data Dummy](#akun-demo--data-dummy)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [Struktur Proyek](#struktur-proyek)
- [API Routes](#api-routes)
- [Keamanan](#keamanan)
- [Status Pengujian](#status-pengujian)
- [Dokumentasi](#dokumentasi)
- [Batasan & Pekerjaan Lanjutan](#batasan--pekerjaan-lanjutan)

---

## Fitur

### Customer

| Fitur | Halaman | Ringkasan |
|---|---|---|
| Landing Page | `/` | Hero, form tracking, layanan, cara kerja, pengenalan AI, CTA, footer |
| Register & Login | `/register`, `/login` | Supabase Auth, validasi, redirect berdasarkan role |
| Package Tracking | `/tracking` | Publik; status, lokasi terakhir, estimasi, timeline, detail disamarkan untuk publik |
| Dashboard | `/dashboard` | Ringkasan paket, keluhan aktif, pengiriman terbaru, lacak cepat, shortcut AI |
| My Shipments | `/shipments` | Daftar paket milik pengguna + search, filter status, pagination |
| Shipment Detail | `/shipments/[id]` | Timeline, detail pengiriman, aksi tanya AI / ajukan keluhan |
| AI Chatbot | `/chat` | SmartTrack AI Assistant, konteks paket, saran pertanyaan, riwayat, hapus riwayat |
| Submit Complaint | `/complaints/new` | Pilih paket, kategori, deskripsi; validasi dan pencegahan duplikat aktif |
| My Complaints | `/complaints` | Filter status, daftar keluhan, detail & tanggapan admin |
| Profile | `/profile` | Ubah nama lengkap dan password (verifikasi password saat ini) |

### Admin / Customer Service

| Fitur | Halaman | Ringkasan |
|---|---|---|
| Admin Dashboard | `/admin` | KPI nyata dari database, chart status, tren 6 bulan, keluhan terbaru, pengiriman terbaru |
| Shipment Management | `/admin/shipments` | Tabel, search, filter status, pagination, tambah, kelola, hapus dengan validasi relasi |
| Create Shipment | `/admin/shipments/new` | Form lengkap; otomatis membuat tracking event awal |
| Edit Shipment | `/admin/shipments/[id]` | Edit data; perubahan status otomatis membuat tracking event |
| Tracking Event Management | `/admin/shipments/[id]` (panel) & `/admin/tracking` | Tambah, edit, hapus event; status shipment diselaraskan dengan event terbaru |
| Complaint Management | `/admin/complaints` | Search, filter kategori & status, pagination |
| Complaint Detail | `/admin/complaints/[id]` | Baca laporan, ubah status, tulis tanggapan (wajib untuk Resolved/Closed) |
| Analytics & Reports | `/admin/reports` | Metrik turunan, chart, ekspor CSV shipments & complaints |

### AI (SmartTrack AI Assistant)

- Menggunakan **Google Gemini API** melalui SDK resmi `@google/genai` **hanya di server**.
- Alur: autentikasi → rate limit → deteksi nomor resi / konteks paket → ambil data dari Supabase → kirim konteks + riwayat terbatas ke Gemini → simpan percakapan → tampilkan jawaban.
- **Grounding:** AI hanya menerima JSON konteks yang disusun backend. Tidak ada akses SQL bebas. Tidak ada nama/email/customer ID yang dikirim ke Gemini.
- **Anti-halusinasi:** system instruction melarang mengarang lokasi, status, estimasi, dan riwayat; nomor resi yang tidak ditemukan dinyatakan terus terang; jika data tidak tersedia AI mengatakan tidak tahu.
- **Keamanan:** pesan pengguna disimpan dengan session + RLS; jawaban assistant disimpan via service role setelah autentikasi. Batas pesan 1.500 karakter, riwayat 12 pesan, 3 nomor resi per pesan, 20 request/menit/user.
- Jika Gemini gagal, UI menampilkan pesan error yang jelas — tidak ada jawaban palsu.

### Keamanan

- Supabase Auth (cookie-based `@supabase/ssr`), verifikasi user dengan `auth.getUser()`.
- Role `customer` / `admin` di tabel `profiles`; role tidak dapat diubah oleh non-admin (trigger + RLS).
- RLS aktif di lima tabel; customer hanya mengakses datanya sendiri.
- `proxy.ts` (Next.js 16) melakukan refresh session dan pemeriksaan akses optimistis; otorisasi sebenarnya ada di layout, API guard, dan RLS.
- API admin selalu memeriksa autentikasi + role admin.
- Service Role Key & Gemini API Key hanya dibaca di server; `.env*` di-ignore kecuali `.env.example`.
- Validasi seluruh input dengan zod di server; keamanan tambahan: sanitasi kata kunci, pencegahan open redirect, CSV formula injection, dan rate limit chat.
- Security headers di `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## Teknologi

- **Next.js 16.5** (App Router, Turbopack, Proxy) + **React 19.3** + **TypeScript strict**
- **Tailwind CSS v4** (loader `@tailwindcss/turbopack`)
- **Supabase** PostgreSQL, Auth, RLS (`@supabase/supabase-js`, `@supabase/ssr`)
- **Google Gemini** (`@google/genai`)
- **Zod v4**, **Lucide Icons**, `server-only`, `clsx`, `tailwind-merge`
- **tsx + node:test** untuk unit test; **PGlite (PostgreSQL WASM)** untuk verifikasi migration, seed, dan RLS tanpa Supabase
- Chart dibuat dengan SVG/CSS sendiri (tanpa library chart)

---

## Quick Start

### Prasyarat

- Node.js 20.9+ (disarankan 22 LTS atau lebih baru; proyek diuji di Node 26)
- Akun Supabase (project gratis cukup)
- Gemini API Key dari Google AI Studio
- Git (opsional)

### 1. Install dependency

```bash
npm install
# Jika PowerShell memblokir npm.ps1: npm.cmd install
```

### 2. Siapkan environment variables

Salin `.env.example` menjadi `.env.local`, lalu isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
GEMINI_API_KEY=<gemini-api-key>
# Opsional:
# GEMINI_MODEL=gemini-3.5-flash-lite
```

Ambil nilai Supabase dari **Project Settings → API**. Jangan pernah commit `.env.local`.

### 3. Siapkan database Supabase

**Cara otomatis (disarankan — tanpa copy-paste SQL):**

1. Di Supabase Dashboard, klik tombol **Connect** → tab **Connection string** → pilih **Session pooler**.
2. Salin URI, ganti `[YOUR-PASSWORD]` dengan password database yang dibuat saat membuat project.
3. Tambahkan baris berikut ke `.env.local` (file ini di-ignore Git; jangan dibagikan):
   ```env
   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
4. Jalankan:
   ```bash
   npm run db:setup
   ```
   Script (`scripts/setup-supabase.mjs`) terhubung langsung ke PostgreSQL Supabase, menjalankan migration + seed, lalu menampilkan jumlah data dan status RLS. Aman dijalankan ulang.

**Cara manual lewat SQL Editor** (bila tidak ingin memakai `DATABASE_URL`):

1. Jalankan `supabase/migrations/20261222000000_init_smarttrack.sql` — membuat 5 tabel, relasi, index, fungsi, trigger, dan RLS policy.
2. Jalankan `supabase/seed.sql` — membuat 3 akun demo, 24 shipment, 129 tracking event, dan 9 keluhan.
3. Keduanya idempotent dan aman dijalankan ulang; password akun demo di-hash dengan `pgcrypto` (skema `extensions`).

Alternatif dengan Supabase CLI: `supabase db push` lalu jalankan isi `supabase/seed.sql` melalui SQL Editor / `db:setup`.

### 4. Atur Supabase Authentication

- **Authentication → URL Configuration**
  - Site URL: `http://localhost:3000` (ganti dengan domain Vercel saat deploy)
  - Redirect URLs: `http://localhost:3000/auth/callback` (tambahkan `https://<domain-anda>/auth/callback` untuk produksi)
- **Authentication → Providers → Email**
  - Untuk demo tanpa email konfirmasi, nonaktifkan **Confirm email**.
  - Jika Confirm email aktif, pendaftar baru harus membuka tautan konfirmasi di email sebelum bisa login. Akun demo dari seed sudah terkonfirmasi.

### 5. Siapkan Gemini API

- Buat API key di Google AI Studio, isi `GEMINI_API_KEY`.
- Model default: `gemini-3.5-flash-lite` (cepat & responsif), dengan fallback otomatis `gemini-3.5-flash` bila model utama sibuk (`503/UNAVAILABLE`) atau timeout 12 detik. Jika ingin model lain, set `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`, misalnya `gemini-3.8-flash`. Hindari `gemini-flash-latest` (alias v1beta, tidak tersedia di API `v1` default SDK) dan `gemini-2.5-flash` (sudah tidak tersedia untuk pengguna baru).
- Fitur chat juga membutuhkan `SUPABASE_SERVICE_ROLE_KEY` (untuk lookup resi publik & menyimpan jawaban assistant).

### 6. Jalankan aplikasi

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

> Tanpa environment variables, aplikasi tetap bisa di-build dan landing page tampil. Halaman login/register menampilkan peringatan konfigurasi, tracking menampilkan pesan "belum tersedia", dan API mengembalikan `503 CONFIG_MISSING`. Tidak ada data palsu yang ditampilkan.

---

## Akun Demo & Data Dummy

Dibuat oleh `supabase/seed.sql`:

| Role | Email | Password | Nama |
|---|---|---|---|
| Admin / CS | `admin@demo.dhl.test` | `DemoDHL2026!` | Admin Customer Service |
| Customer | `customer@demo.dhl.test` | `DemoDHL2026!` | Raka Pratama (15 paket) |
| Customer | `customer2@demo.dhl.test` | `DemoDHL2026!` | Sinta Maharani (9 paket) |

> Akun demo hanya untuk prototype akademik. Ganti/hapus akun demo sebelum menggunakan data nyata.

Di halaman `/login` tersedia panel **"Masuk cepat akun demo"**: klik salah satu kartu akun (Customer, Customer 2, atau Admin / CS), email dan password terisi otomatis, lalu klik **Masuk**. Customer diarahkan ke `/dashboard`, Admin diarahkan ke `/admin`.

Contoh nomor resi dummy:

| Nomor Resi | Status | Pemilik |
|---|---|---|
| `DHL123456789` | Delivered | customer@demo.dhl.test |
| `DHL123456790` | In Transit | customer@demo.dhl.test |
| `DHL123456791` | Out for Delivery | customer@demo.dhl.test |
| `DHL123456792` | Delivery Exception | customer@demo.dhl.test |
| `DHL123456793` | Delivered | customer@demo.dhl.test |
| `DHL123456801` | In Transit | customer@demo.dhl.test |
| `DHL123456795` | Arrived at Facility | customer2@demo.dhl.test |
| `DHL123456802` | Delivery Exception | customer2@demo.dhl.test |

Nomor resi mengikuti format `DHL` + 9–12 digit angka. 24 nomor dummy berurutan dari `DHL123456789` hingga `DHL123456812`.

---

## Environment Variables

| Variable | Wajib | Terlihat di browser | Kegunaan |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | Ya (by design) | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya | Ya (by design) | Anon key untuk Supabase Auth & query dengan RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya untuk tracking publik, AI, seed | **Tidak** | Lookup tracking publik (disanitasi) & simpan jawaban AI |
| `GEMINI_API_KEY` | Ya untuk chatbot | **Tidak** | Memanggil Gemini API |
| `GEMINI_MODEL` | Tidak | Tidak | Override model utama (default `gemini-3.5-flash-lite`) |
| `GEMINI_FALLBACK_MODEL` | Tidak | Tidak | Model cadangan saat model utama sibuk (default `gemini-3.5-flash`) |
| `DATABASE_URL` | Tidak (hanya `db:setup`) | **Tidak** | Connection string PostgreSQL untuk script setup database; berisi password DB |

Validasi env ada di `lib/supabase/config.ts` (publik) dan `lib/env.ts` (rahasia server).

---

## Scripts

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Menjalankan development server |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm test` | Unit test validasi & util (`tests/unit.test.ts`) |
| `npm run test:sql` | Verifikasi migration, seed, idempotensi, dan RLS di PGlite (`tests/sql-verify.mjs`) |
| `npm run db:setup` | Kirim migration + seed langsung ke Supabase memakai `DATABASE_URL` (tanpa copy-paste SQL) |
| `npm run check` | typecheck + lint + unit test + SQL test + build |

---

## Struktur Proyek

```text
app/
  page.tsx                     Landing page
  layout.tsx                   Root layout, font Inter, ToastProvider
  error.tsx, not-found.tsx, loading.tsx
  login/, register/
  tracking/
  auth/callback/route.ts
  (customer)/
    layout.tsx                 requireCustomer + AppShell
    dashboard/
    shipments/, shipments/[id]/
    chat/
    complaints/, complaints/new/, complaints/[id]/
    profile/
  admin/
    layout.tsx                 requireAdmin + AppShell
    page.tsx
    shipments/, shipments/new/, shipments/[id]/
    tracking/
    complaints/, complaints/[id]/
    reports/
  api/
    auth/login, auth/register, auth/logout
    tracking/[trackingNumber]
    chat
    complaints
    profile
    admin/shipments, admin/shipments/[id], admin/shipments/[id]/events
    admin/events/[id]
    admin/complaints, admin/complaints/[id]
    admin/analytics
    admin/reports/export
components/
  ui/                          Button, Badge, Card, Alert, EmptyState, Pagination, Toast, ConfirmDialog, dll.
  landing/, tracking/, auth/, complaints/, profile/, chat/, admin/, layout/
hooks/
  use-auto-scroll.ts           Auto-scroll panel pesan chatbot
public/
  robots.txt                   Allow halaman publik, disallow halaman terautentikasi
lib/
  supabase/config.ts, server.ts, admin.ts, proxy.ts
  auth.ts, api.ts, env.ts, validations.ts, constants.ts, status.ts, utils.ts, styles.ts
  tracking.ts, chat-context.ts, gemini.ts, rate-limit.ts, analytics.ts, admin-shipments.ts
proxy.ts
supabase/migrations/20261222000000_init_smarttrack.sql
supabase/seed.sql
scripts/setup-supabase.mjs     Setup migration + seed otomatis via DATABASE_URL
tests/unit.test.ts             Unit test validasi & util
tests/sql-verify.mjs           Verifikasi SQL/RLS dengan PGlite
docs/
types/index.ts
public/
```

---

## API Routes

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/tracking/[trackingNumber]` | Publik | Lookup resi; nama disamarkan untuk publik; `is_masked`, `access` |
| POST | `/api/auth/register` | Publik | Registrasi customer |
| POST | `/api/auth/login` | Publik | Login, redirect sesuai role |
| POST | `/api/auth/logout` | Session | Logout |
| GET, POST, DELETE | `/api/chat` | Customer | Riwayat, kirim pesan (Gemini), hapus riwayat |
| GET, POST | `/api/complaints` | Customer (GET juga admin) | Daftar & buat keluhan |
| PATCH | `/api/profile` | Customer/Admin | `update_name` / `change_password` |
| GET, POST | `/api/admin/shipments` | Admin | Daftar (q, status, page, per_page) & buat |
| GET, PATCH, DELETE | `/api/admin/shipments/[id]` | Admin | Detail, ubah, hapus (ditolak 409 bila ada keluhan) |
| POST | `/api/admin/shipments/[id]/events` | Admin | Tambah tracking event |
| PATCH, DELETE | `/api/admin/events/[id]` | Admin | Ubah / hapus tracking event |
| GET | `/api/admin/complaints` | Admin | Daftar keluhan dengan filter |
| GET, PATCH | `/api/admin/complaints/[id]` | Admin | Detail & update status/tanggapan |
| GET | `/api/admin/analytics` | Admin | Statistik dari database |
| GET | `/api/admin/reports/export?type=shipments\|complaints` | Admin | Unduh CSV |

Semua endpoint admin mengembalikan `401` bila belum login, `403` bila bukan admin, dan `503` bila konfigurasi server belum lengkap.

---

## Keamanan

- **RLS** diterapkan untuk `profiles`, `shipments`, `tracking_events`, `complaints`, `chat_messages` — lihat `docs/DATABASE.md` untuk matriks akses.
- **Defense in depth:** `proxy.ts` → layout guard → API guard → RLS. `proxy.ts` bukan satu-satunya lapisan otorisasi.
- **Service role** hanya digunakan di `lib/tracking.ts` (lookup publik yang disanitasi) dan `app/api/chat/route.ts` (lookup resi publik dalam konteks + simpan jawaban assistant). Tidak pernah dikirim ke client.
- **Gemini** hanya dipanggil dari `lib/gemini.ts` (server-only). Prompt tidak pernah memuat nama/email pelanggan.
- **Tidak ada SQL bebas dari AI.** Backend yang menentukan query dan data yang boleh dikirim.
- **Rate limit** chat: 20 pesan/menit/user (in-memory per instance; untuk skala produksi gunakan penyimpanan bersama).
- **Audit log** tidak termasuk cakupan PRD.

---

## Status Pengujian

**Verifikasi otomatis & tanpa kredensial:**

- `npm run typecheck`, `npm run lint` — lulus.
- `npm test` — 20 unit test lulus.
- `npm run test:sql` — 26 pemeriksaan SQL/RLS lulus di PGlite (migration, seed, idempotensi, RLS, trigger, relasi).
- `npm run build` — sukses; route customer/admin dinamis (`ƒ`), landing statis (`○`).
- Smoke test HTTP tanpa env: halaman publik `200`; halaman protected mengarahkan ke login; API mengembalikan `503` konfigurasi.

**Verifikasi live dengan Supabase + Gemini (22 Desember 2026):**

- `npm run db:setup` berhasil mengisi Supabase: profiles 3, shipments 24, tracking_events 129, complaints 9, RLS 5/5.
- **28/28 pengujian live lulus** pada build produksi lokal: tracking publik & penyamaran nama, login customer/admin, dashboard customer/admin, otorisasi (customer ditolak 403 dari API admin; data customer lain tidak bocor), analytics (24/11/7/4/9), ekspor CSV, create + add event + delete shipment, proteksi hapus shipment berkeluhan (409), chat Gemini (status paket valid, resi tidak ditemukan, riwayat tersimpan & terhapus).
- Chat live awalnya memakai fallback `gemini-3.5-flash-lite` saat `gemini-3.5-flash` sedang `503/UNAVAILABLE`; sejak 24 Des 2026 `gemini-3.5-flash-lite` dijadikan model utama agar respons cepat, dengan `gemini-3.5-flash` sebagai cadangan.
- Detail lengkap: [`docs/TESTING.md`](docs/TESTING.md) bagian C.2.

**Belum diuji live / tersisa:**

- 11 dari 13 skenario evaluasi AI belum dijalankan (baru AI-01 & AI-06 yang lulus live) — lihat [`docs/AI_EVALUATION.md`](docs/AI_EVALUATION.md).
- Submit keluhan (POST) dan update keluhan admin (PATCH) via API live belum dijalankan (validasi + RLS sudah lulus di PGlite).
- Registrasi akun dengan email baru belum diuji live (baru email duplikat yang diuji → 409).
- Uji visual responsif di browser (375px/768px/1280px), deployment Vercel, dan CI belum dilakukan.

---

## Dokumentasi

- [`docs/PRD.md`](docs/PRD.md) — Product Requirements Document
- [`docs/DATABASE.md`](docs/DATABASE.md) — skema, relasi, index, RLS, seed
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — rencana & status per fase
- [`docs/TESTING.md`](docs/TESTING.md) — hasil pengujian & checklist 14 skenario
- [`docs/AI_EVALUATION.md`](docs/AI_EVALUATION.md) — 12 skenario evaluasi AI
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — langkah deploy Vercel
- [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md) — catatan pengembangan & prompt
- [`AGENTS.md`](AGENTS.md) — aturan kontribusi & keamanan

---

## Batasan & Pekerjaan Lanjutan

- Verifikasi live Supabase (auth, RLS, CRUD, keluhan, analytics) dan Gemini (12 skenario) belum dilakukan karena tidak ada kredensial di lingkungan pengembangan. Ini pekerjaan pertama setelah `.env.local` diisi.
- Belum ada notifikasi email untuk perubahan status keluhan (di luar cakupan PRD).
- Belum ada fitur lupa/reset password dan verifikasi email manual di UI (konfirmasi email memakai tautan bawaan Supabase).
- Belum ada penghapusan keluhan dari UI admin; penghapusan shipment yang memiliki keluhan sengaja ditolak untuk menjaga integritas relasi.
- Rate limit chat bersifat per instance (in-memory); production multi-instance sebaiknya memakai Redis/Upstash.
- Belum ada CI/CD GitHub Actions maupun deployment Vercel (langkah tersedia di `docs/DEPLOYMENT.md`).
- Chart dibuat sederhana dengan SVG/CSS; belum ada filter rentang tanggal kustom.

---

© 2026 DHL SmartTrack AI — prototype akademik. Bukan afiliasi resmi DHL.
