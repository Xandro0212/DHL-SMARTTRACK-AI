<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow those reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# AGENTS.md — Panduan Kontribusi DHL SmartTrack AI

Dokumen ini adalah aturan utama bagi siapa pun (manusia atau AI coding agent) yang mengubah repositori ini.

## 1. Konteks Produk

- **Nama:** DHL SmartTrack AI (prototype akademik studi kasus DHL).
- **Sifat:** Bukan aplikasi resmi, bukan sistem internal DHL, tidak terhubung ke operasional DHL. Semua data adalah dummy.
- **Bahasa UI:** Indonesia. **Bahasa kode/identifier:** Inggris. **Status & kategori:** mengikuti label PRD (Inggris).
- **Sumber kebenaran requirement:** `docs/PRD.md`. Rencana & status: `docs/IMPLEMENTATION_PLAN.md`. Skema database: `docs/DATABASE.md`.

## 2. Stack & Versi

- Next.js **16.5** App Router + Turbopack, React **19.3**, TypeScript strict.
- Tailwind CSS **v4** melalui loader `@tailwindcss/turbopack` (lihat `next.config.ts` dan `app/globals.css`).
- Supabase PostgreSQL + Supabase Auth via `@supabase/ssr`.
- Google Gemini via `@google/genai` **hanya di server**.
- Validasi: `zod` v4. Ikon: `lucide-react`. Tanpa library chart eksternal (chart SVG/CSS di `components/admin/Charts.tsx`).

## 3. Perintah Penting

```bash
npm install
npm run dev          # development server
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm test             # unit test validasi & util (node:test + tsx)
npm run test:sql     # verifikasi migration, seed, idempotensi & RLS di PGlite
npm run db:setup     # terapkan migration + seed ke Supabase via DATABASE_URL (tanpa copy-paste SQL)
npm run build        # build produksi
npm run check        # typecheck + lint + unit test + SQL test + build
```

Gunakan `npm.cmd` bila PowerShell memblokir `npm.ps1`.

## 4. Peta Arsitektur

```text
app/
  page.tsx                       Landing page (publik, statis)
  login/, register/              Auth pages (client form + API routes)
  tracking/                      Tracking publik
  (customer)/                    Route group customer: layout memanggil requireCustomer()
    dashboard/, shipments/, chat/, complaints/, profile/
  admin/                         Admin: layout memanggil requireAdmin()
  api/                           Route handlers (auth, tracking, chat, complaints, admin/*)
  auth/callback/                 Exchange code konfirmasi email Supabase
components/
  ui/                            Design system primitives
  landing/, tracking/, auth/, complaints/, profile/, chat/, admin/, layout/
hooks/
  use-auto-scroll.ts             Auto-scroll panel chat
public/
  robots.txt                     Aturan crawler (halaman privat di-disallow)
lib/
  supabase/config.ts             Env publik + validasi (aman untuk proxy)
  supabase/server.ts             Client session pengguna (RLS aktif) — server-only
  supabase/admin.ts              Service role client — server-only, bypass RLS
  supabase/proxy.ts              Refresh session + pemeriksaan akses optimistis
  auth.ts                        getAuthenticatedUser, requireUser/Customer/Admin
  api.ts                         Guard API, helper respons & parsing
  validations.ts                 Semua schema zod
  tracking.ts                    Lookup tracking publik + penyamaran data
  chat-context.ts                Pengambilan konteks pengiriman untuk AI
  gemini.ts                      System instruction + pemanggilan Gemini
  analytics.ts                   Agregasi statistik admin dari database
  admin-shipments.ts             Sinkronisasi status shipment dengan event terbaru
  constants.ts, status.ts, utils.ts, styles.ts, env.ts, rate-limit.ts
proxy.ts                         Proxy Next 16 (pengganti middleware)
supabase/migrations/             Migration SQL idempotent
supabase/seed.sql                Seed data dummy idempotent
tests/unit.test.ts               Unit test validasi & util
tests/sql-verify.mjs             Verifikasi SQL/RLS dengan PGlite (auth & pgcrypto distub)
docs/                            PRD, database, rencana, testing, deployment, log
```

## 5. Aturan Keamanan yang Tidak Boleh Dilanggar

1. **Jangan pernah** memberi prefix `NEXT_PUBLIC_` pada `SUPABASE_SERVICE_ROLE_KEY` atau `GEMINI_API_KEY`.
2. Jangan pernah mengimpor `lib/supabase/admin.ts`, `lib/env.ts`, `lib/gemini.ts`, `lib/chat-context.ts`, `lib/tracking.ts`, atau `lib/analytics.ts` dari Client Component (`"use client"`). File-file itu memakai `import "server-only"`.
3. Semua `/api/admin/*` wajib memanggil `requireApiAuth(["admin"])` dan memakai client session pengguna (RLS) — service role hanya untuk tracking publik, konteks AI, dan penyimpanan jawaban assistant.
4. Otorisasi tidak boleh hanya mengandalkan `proxy.ts`. Layout (`requireCustomer`/`requireAdmin`), API guard, dan RLS adalah lapisan wajib.
5. Customer hanya boleh membaca/menulis data miliknya. Jangan menambah policy RLS yang membuka `shipments`, `complaints`, atau `chat_messages` untuk anon/authenticated lain.
6. Data publik tracking tidak boleh memuat `customer_id`, email, atau nama lengkap pengirim/penerima sebelum disamarkan (`maskName`).
7. Semua input dari client divalidasi ulang di server dengan schema zod di `lib/validations.ts`.
8. AI tidak boleh menjalankan SQL bebas. Konteks disusun backend (`buildChatContext`), Gemini hanya menerima JSON konteks yang sudah dibatasi + riwayat terbatas.
9. Jangan menampilkan error mentah dari Supabase/Gemini ke pengguna; log detail di server, kirim pesan yang ramah dan jelas.
10. Jangan commit `.env.local` atau kredensial. Perbarui `.env.example` tanpa nilai rahasia.

## 6. Aturan Data & Database

- Tabel: `profiles`, `shipments`, `tracking_events`, `complaints`, `chat_messages`.
- Status pengiriman: `Shipment Created`, `Picked Up`, `In Transit`, `Arrived at Facility`, `Out for Delivery`, `Delivered`, `Delivery Exception`.
- Kategori keluhan: `Delayed Delivery`, `Package Not Received`, `Damaged Package`, `Incorrect Delivery`, `Other Issues`.
- Status keluhan: `Open`, `In Progress`, `Resolved`, `Closed`.
- Jika menambah/mengubah status/kategori: perbarui **semua** tempat berikut: `lib/constants.ts`, `lib/status.ts`, constraint CHECK di migration, `supabase/seed.sql`, `tests/unit.test.ts`, dokumen.
- Migration dan seed harus **idempotent** (aman dijalankan ulang).
- `tracking_events` adalah sumber timeline. Menambah/mengedit/menghapus event memanggil `syncShipmentStatus()` sehingga status shipment = status event dengan `event_time` terbaru. Mengubah status shipment via form edit otomatis membuat event baru.
- Menghapus shipment yang masih memiliki keluhan ditolak (validasi relasi di API + FK `ON DELETE RESTRICT`).
- Semua waktu ditampilkan dalam **Asia/Jakarta** menggunakan helper di `lib/utils.ts` agar aman hidrasi server/client. Input `datetime-local` dianggap WIB lalu dikonversi via `jakartaInputToIso`.

## 7. Aturan Next.js 16 di Repositori Ini

- `params` dan `searchParams` adalah `Promise` di page/layout/route — selalu `await`.
- Middleware kini bernama **Proxy** (`proxy.ts` di root).
- `cookies()` selalu dipanggil sebelum pengecekan env di `createSupabaseServerClient()` agar route ber-session tidak pernah di-prerender statis. Layout customer/admin juga mengekspor `dynamic = "force-dynamic"`.
- Jangan mengaktifkan kembali `cacheComponents` tanpa menyesuaikan seluruh pola auth/cookies.
- Route handler dinamis secara default; jangan menambahkan cache pada respons yang memuat data pengguna.
- Baca dokumentasi lokal di `node_modules/next/dist/docs/` sebelum memakai API Next yang tidak umum.

## 8. Aturan UI/UX

- Identitas visual: kuning `#FFCC00`, merah `#D40511`, gelap `#171717`, latar `#F7F7F7`, putih, font Inter.
- Gunakan komponen di `components/ui/` dan kelas di `lib/styles.ts` agar konsisten. Jangan membuat tombol/link tanpa aksi nyata.
- Setiap form wajib: label, validasi client, validasi server, loading state, pesan error, notifikasi sukses (`useToast`), dan state disabled saat submit.
- Setiap daftar wajib menangani: loading (`loading.tsx`/skeleton atau pending state), empty state, error state (error boundary/alert), dan pagination bila data bisa banyak.
- Mobile-first: sidebar admin/customer menjadi drawer di bawah `lg`; tabel lebar memakai wrapper `overflow-x-auto`; jangan ada overflow horizontal di body.
- Gunakan `next/link` untuk navigasi internal. Jangan memakai `<img>` untuk aset Next bila bisa dihindari.
- Teks akademik/disclaimer jangan dihapus dari landing/footer/auth.

## 9. Aturan AI (Gemini)

- System instruction ada di `lib/gemini.ts` (`AI_SYSTEM_INSTRUCTIONS`) dan mengikuti 10 aturan PRD + aturan grounding tambahan. Jangan melemahkan aturan "gunakan hanya konteks dari backend".
- Konteks (`lib/chat-context.ts`) hanya memuat: nomor resi, status, asal, tujuan, estimasi, timestamp, flag `milik_pengguna`, dan maksimal 10 event terbaru. **Jangan menambahkan nama, email, atau customer_id ke konteks.**
- Pesan pengguna disimpan lewat client session (RLS), jawaban assistant lewat service role setelah autentikasi. Jangan membuka policy insert `sender = 'assistant'` untuk client.
- Batas: pesan 1–1500 karakter, riwayat 12 pesan, maksimal 3 nomor resi per pesan, 20 request/menit/user (in-memory).
- Kegagalan Gemini harus mengembalikan error yang jelas; jangan pernah membuat jawaban palsu/fallback yang seolah-olah dari AI.
- Evaluasi AI dilakukan manual/terdokumentasi di `docs/AI_EVALUATION.md`; jangan menandai skenario lulus tanpa menjalankannya dengan API key nyata.

## 10. Definisi "Selesai"

Sebuah perubahan baru boleh disebut selesai jika:
1. `npm run check` lulus (typecheck, lint, unit test, SQL test PGlite, build).
2. Tidak ada klaim fitur yang belum diuji dengan kredensial nyata. Bedakan jelas antara **terverifikasi tanpa kredensial** (build, unit test, smoke test) dan **memerlukan verifikasi manual** (Supabase/Gemini live).
3. Dokumentasi terkait diperbarui (`README.md`, `docs/...`) bila perilaku, env, atau skema berubah.
