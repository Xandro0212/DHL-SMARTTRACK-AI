# DEVELOPMENT LOG — DHL SmartTrack AI

Catatan pengembangan, prompt yang digunakan, keputusan teknis, bug yang diperbaiki, dan status terkini.

- **Tanggal sesi:** 22 Desember 2026
- **Agent:** OpenCode AI Coding Agent
- **Workspace:** `UAS AI` (awalnya kosong)
- **Node.js:** v26.13.0 (npm 11.20.0; PowerShell memblokir `npm.ps1`, gunakan `npm.cmd`)
- **Kredensial saat pengembangan:** tidak tersedia (Supabase URL/keys dan Gemini API key kosong)

---

## 1. Prompt yang Digunakan

### Master Prompt (ringkas)

> Bertindaklah sebagai Senior Full-Stack Developer, UI/UX Designer, Software Architect, dan AI Engineer. Bangun aplikasi web "DHL SmartTrack AI" berdasarkan PRD: Next.js App Router, TypeScript, Tailwind CSS, Supabase PostgreSQL + Auth, Gemini API, Lucide Icons, siap deploy Vercel. Gunakan desain DHL-inspired (#FFCC00, #D40511, #171717, #F7F7F7, #FFFFFF, Inter). Implementasikan fitur customer, admin/CS, AI chatbot nyata yang grounded pada data Supabase, database 5 tabel dengan RLS, keamanan, dokumentasi, dummy data, pengujian, dan deployment. Jangan membuat fitur/tombol palsu; jangan mengklaim fitur selesai jika belum diuji.

### Urutan prompt PRD

| Prompt | Isi | Tindak lanjut dalam sesi ini |
|---|---|---|
| Master + Prompt 1 | Baca PRD & AGENTS, setup project, dependency, struktur folder, dokumentasi setup | Dibuat dalam satu rangkaian karena workspace masih kosong: scaffold Next 16.5.3, dependency, config, env, dokumen. |
| Prompt 2 | UI/UX semua halaman sesuai PRD, responsif, tanpa tombol mati | Design system + seluruh halaman publik/customer/admin diimplementasikan. |
| Prompt 3 | Database, migration, 5 tabel, relasi, index, auth, role, RLS, seed | Migration & seed ditulis; API auth, proxy, guard, halaman login/register dibuat. |
| Prompt 4 | Tracking system + CRUD shipment admin | `lib/tracking.ts`, API tracking, halaman tracking/detail, CRUD admin, event manager, sinkronisasi status. |
| Prompt 5 | Complaint management customer & admin | API, form, daftar/detail customer, daftar/detail admin, tanggapan. |
| Prompt 6 | Integrasi Gemini + konteks Supabase + simpan percakapan | `lib/gemini.ts`, `lib/chat-context.ts`, `/api/chat`, halaman chat, rate limit. |
| Prompt 7 | Selesaikan dashboard analytics dengan data real | `lib/analytics.ts`, charts, `/admin`, `/admin/reports`, ekspor CSV. |
| Prompt 8 | Audit menyeluruh, perbaiki bug, laporan testing, siap demo | Audit kode, typecheck, lint, unit test, build, smoke test HTTP; dokumen testing & AI evaluation dibuat dengan status jujur. |

Karena sesi dimulai dari folder kosong dan kredensial tidak tersedia, fase 1–7 dikerjakan secara berurutan dalam satu sesi, lalu fase 8 dilakukan sejauh mungkin tanpa kredensial. **Tidak ada klaim uji live Supabase/Gemini.**

---

## 2. Kronologi Pekerjaan

### 2.1 Inspeksi awal
- Workspace kosong.
- Node.js v26.13.0 tersedia; `npm` via PowerShell diblokir execution policy → memakai `npm.cmd`.
- Git tersedia; tidak ada environment variable Supabase/Gemini; Supabase CLI/Docker tidak terpasang.
- `create-next-app` pada folder bernama `UAS AI` ditolak karena aturan nama npm → scaffold dibuat di folder temp `dhl-smarttrack-ai` lalu disalin ke workspace.

### 2.2 Setup
- Next.js 16.5.3, React 19.3.1, Tailwind 4.3.3 via `@tailwindcss/turbopack`.
- Dependency ditambahkan: `@supabase/ssr`, `@supabase/supabase-js`, `@google/genai` 3.12.0, `lucide-react`, `zod` 4, `clsx`, `tailwind-merge`, `server-only`; dev `tsx`.
- `next.config.ts`: `cacheComponents`/`partialPrefetching` bawaan scaffold dihapus agar pola auth dinamis standar; loader CSS Tailwind dipertahankan; security headers ditambahkan.
- `.gitignore` diperbaiki agar `.env.example` tetap ter-commit.
- `.env.example` tanpa nilai rahasia.

### 2.3 Database
- Migration `20261222000000_init_smarttrack.sql`: 5 tabel, check constraint, FK, index, fungsi `set_updated_at`, `is_admin`, `handle_new_user`, `prevent_profile_privilege_change`, trigger, RLS lengkap, grant execute.
- `seed.sql` dihasilkan dengan generator sementara (tidak disertakan di repo): 3 akun auth + identities, 3 profil, 24 shipment, 129 event, 9 keluhan; ID deterministik; idempotent.
- Verifikasi otomatis dengan PGlite (`tests/sql-verify.mjs`): migration + seed dijalankan di PostgreSQL WASM, termasuk rerun idempotensi dan pengujian RLS untuk anon/customer/admin. Verifikasi ini menemukan bug titik koma pada seed yang kemudian diperbaiki (lihat bagian 4). Hasil akhir: 26/26 pemeriksaan lulus.

### 2.4 Backend/API
- Auth: register/login/logout/callback.
- Tracking publik via service role + sanitasi.
- Complaints customer/admin.
- Admin shipments + events + sinkronisasi status.
- Chat: context builder + Gemini + simpan pesan + rate limit.
- Analytics + ekspor CSV.

### 2.5 Frontend
- Design system dan seluruh halaman.
- Chart SVG/CSS kustom (`StatusBarChart`, `DonutChart`, `MonthlyTrendChart`).
- Layout admin/customer dengan sidebar gelap + drawer mobile.
- Form client dengan validasi, loading, error, toast, dialog konfirmasi.

### 2.6 Verifikasi & perbaikan
Detail bug ada di bagian 4. Hasil akhir ada di bagian 5.

---

## 3. Keputusan Teknis Penting

| Topik | Keputusan | Alasan |
|---|---|---|
| Tracking publik | Service role + sanitasi eksplisit | Anon tidak boleh membaca tabel langsung; data publik tetap tersedia tanpa login. |
| Insert jawaban AI | Service role setelah user terautentikasi | Mencegah pemalsuan jawaban assistant dari client. |
| Admin API | Session pengguna (RLS) + cek role | Tidak perlu service role untuk operasi admin; RLS tetap menjadi lapisan keamanan. |
| Sync status | Event terbaru menentukan status; edit status shipment membuat event | Menjaga konsistensi timeline dan status. |
| Hapus shipment | Ditolak 409 bila ada keluhan | Integritas relasi; PRD meminta validasi relasi. |
| Model Gemini | Default `gemini-3.5-flash-lite`, cadangan `gemini-3.5-flash`, override `GEMINI_MODEL`/`GEMINI_FALLBACK_MODEL` | `gemini-flash-latest` tidak tersedia di API `v1` default SDK; `gemini-3.5-flash` sering `503`/timeout ±15 detik, sedangkan `gemini-3.5-flash-lite` konsisten menjawab cepat (±1,3–3 detik). |
| Chart | SVG/CSS kustom | Tanpa dependency chart, bundle ringan. |
| Timezone | Semua format & input `datetime-local` memakai Asia/Jakarta | Konsisten antara server dan client, menghindari hydration mismatch. |
| Ekspor CSV | BOM UTF-8 + escape kutip + proteksi formula injection | Kompatibel Excel dan aman. |
| Build tanpa env | Client Supabase mengembalikan `null` + pesan konfigurasi | Build tetap lulus; tidak ada data palsu. |

---

## 4. Bug & Masalah yang Ditemukan dan Diperbaiki

| # | Masalah | Dampak | Perbaikan |
|---|---|---|---|
| 1 | `create-next-app` menolak nama folder `UAS AI` | Scaffold gagal | Scaffold di folder temp `dhl-smarttrack-ai`, lalu disalin ke workspace |
| 2 | `npm` PowerShell diblokir execution policy | Perintah npm gagal | Memakai `npm.cmd` |
| 3 | Tanggal mustahil `2026-02-31` lolos validasi | Data estimasi tidak valid bisa masuk | Refine round-trip `toISOString().slice(0,10) === value`; ditambah unit test |
| 4 | `fieldErrors` memakai `error.flatten()` yang bertipe `{}` untuk schema tertentu | TypeScript error | Iterasi `error.issues` untuk membangun map field → pesan |
| 5 | `RegisterResponse` tidak memiliki `error` | TypeScript error | Tambah properti `error?: string` |
| 6 | `readApiError` dipanggil setelah `response.json()` dikonsumsi di beberapa form | Pesan error server hilang | Gunakan `data?.error` dari JSON yang sudah diparse |
| 7 | Route customer/admin ditandai statis (○) pada build tanpa env | Di produksi ber-env, route bisa menyajikan redirect statis "konfigurasi" | Panggil `cookies()` sebelum cek env di `createSupabaseServerClient()` + `dynamic = "force-dynamic"` di layout customer/admin; build ulang menunjukkan semua route ber-session `ƒ` |
| 8 | Import/ekspor tidak terpakai (`MapPin`, `PackageCheck`, `ArrowRight`, `UserRole`) | Lint warning/error | Dibersihkan |
| 9 | `selectClass` memakai `appearance-none` tanpa ikon panah | Select tidak menampilkan indikator dropdown | Gaya select disederhanakan, panah native dipertahankan |
| 10 | Potensi drawer mobile tetap terbuka setelah klik logo | UX buruk | `Brand` menerima `onClick`; drawer menutup saat navigasi |
| 11 | Auto-scroll chat memakai `scrollIntoView` | Halaman luar ikut bergulir saat membuka chat | Scroll diarahkan ke container pesan (`scrollTop`) |
| 12 | Pesan user optimistis tertinggal saat API menolak sebelum menyimpan | UI menampilkan pesan yang tidak tersimpan | Bubble ditarik kembali dan teks dikembalikan ke input |
| 13 | Form tanggapan admin tidak sinkron setelah simpan (spasi) | Indikator "belum disimpan" bisa tetap muncul | State di-trim setelah sukses + `key` per keluhan |
| 14 | Request `datetime-local` dengan detik ditolak | Input browser tertentu gagal | `jakartaInputToIso` menerima format dengan/tanpa detik |
| 15 | `hover:shadow-float/20` bukan utility valid | Kelas tidak berefek | Diganti `hover:shadow-card` |
| 16 | `seed.sql` memiliki titik koma setelah baris VALUES terakhir insert `shipments` sebelum `ON CONFLICT` | Seed gagal dijalankan di PostgreSQL (`syntax error at or near "on"`) | Titik koma dihapus; seed lolos PGlite dan idempotensi terverifikasi |
| 17 | Constraint `chat_messages.message` maks. 4000 karakter berisiko menolak jawaban AI yang panjang | Jawaban AI bisa gagal tersimpan | Constraint dinaikkan ke 8000, jawaban dipotong maks. 8000 sebelum disimpan; `maxOutputTokens` dinaikkan ke 2048 untuk ruang proses model |
| 18 | Pola error Gemini `/404\|not found\|model/i` terlalu luas | Error gangguan umum bisa salah dilaporkan sebagai "model tidak tersedia" | Pola dipersempit ke `404`, `not found`, `not supported for generatecontent` |
| 19 | Model default `gemini-flash-latest` tidak tersedia di API `v1` yang dipakai SDK (`404 NOT_FOUND`), hanya ada di `v1beta` | Chat live gagal meski API key valid | Default diganti ke `gemini-3.5-flash` (terverifikasi `generateContent` berhasil); `gemini-2.5-flash` juga sudah tidak tersedia untuk pengguna baru |
| 20 | Model utama `gemini-3.5-flash` dapat mengembalikan `503 UNAVAILABLE` atau menggantung; retry ke model yang sama tidak membantu | Chat gagal atau menggantung | Setiap panggilan dibatasi `AbortSignal.timeout(15_000)`; bila model utama gagal, langsung fallback ke `gemini-3.5-flash-lite` (`GEMINI_FALLBACK_MODEL`). Live: 4 panggilan chat sukses via fallback (±1,3 detik) |
| 21 | Pesan pengguna yang gagal dijawab tertinggal di riwayat; model dapat menjawab ulang pertanyaan lama | Jawaban AI tidak sesuai pertanyaan terbaru | `fetchChatHistory` hanya mengirim pasangan user→assistant lengkap; prompt menegaskan "Jawab HANYA pertanyaan terakhir" |
| 22 | Konteks AI mengirim timestamp ISO UTC; AI menyebut "12 Desember" untuk event yang di WIB terjadi 13 Desember | Tanggal di jawaban AI meleset satu hari | Semua waktu di konteks diformat ke WIB + catatan eksplisit; live terverifikasi AI menyebut 13 Desember 2026 pukul 06.34 WIB |
| 23 | Pengguna merasa Gemini "belum terhubung" karena chat lama merespons (±22–24 detik): model utama `gemini-3.5-flash` timeout 12–15 detik lalu fallback | UX buruk, seolah koneksi gagal | Urutan model dibalik: `gemini-3.5-flash-lite` jadi utama (cepat), `gemini-3.5-flash` jadi cadangan, timeout 12 detik; live tes `POST /api/chat` sukses |
| 24 | Permintaan pengguna (24 Des 2026): login demo yang mudah | — | Panel "Masuk cepat akun demo" di `/login` (Customer, Customer 2, Admin/CS) mengisi email+password otomatis; ketiga akun terverifikasi live |

---

## 5. Hasil Verifikasi Akhir (sebelum dokumen ini ditulis)

- `npm run typecheck` → lulus.
- `npm run lint` → lulus (0 error, 0 warning).
- `npm test` → 20/20 lulus.
- `npm run test:sql` → 26/26 pemeriksaan SQL lulus di PGlite (migration, seed, idempotensi, RLS, trigger, relasi); skema `auth`/`pgcrypto` distub.
- `npm run build` → sukses; semua route ber-session bertanda `ƒ`; landing `○`.
- Smoke test HTTP produksi lokal tanpa env → halaman publik `200` dengan penanda konten utama; `/dashboard`, `/admin`, `/chat` mengarahkan ke `/login?error=konfigurasi`; API konfigurasi mengembalikan `503` JSON; resi format salah `400`; halaman tidak ada `404`.
- `npm run check` final dijalankan ulang setelah seluruh perubahan kode & dokumen; hasil akhir dicatat di `docs/TESTING.md`.

---

## 6. Pekerjaan yang Masih Tersisa

1. Isi `.env.local` (Supabase URL, anon key, service role, Gemini key) — tidak tersedia di sesi ini.
2. Jalankan migration + seed di project Supabase nyata.
3. Jalankan 14 skenario di `docs/TESTING.md` dan 13 skenario di `docs/AI_EVALUATION.md`; perbaiki bug live bila ada.
4. Uji visual di browser (desktop/mobile) dan aksesibilitas keyboard.
5. Push ke GitHub dan deploy Vercel sesuai `docs/DEPLOYMENT.md`.
6. Opsional: E2E Playwright, CI GitHub Actions, rate limit Redis, notifikasi email, reset password, pengukuran KPI pengguna.

---

## 7. Verifikasi Kredensial Pengguna (22 Des 2026, setelah pengembangan awal)

Pengguna mengisi `.env.local` dan meminta verifikasi. Pemeriksaan awal tanpa membocorkan nilai rahasia menemukan:

- `NEXT_PUBLIC_SUPABASE_URL` berisi **publishable key** (`sb_publishable_...`), bukan URL project. Akibatnya seluruh panggilan Supabase gagal (`Failed to parse URL`). Perlu diganti dengan Project URL `https://<project-ref>.supabase.co` dari Supabase Dashboard.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: JWT legacy dengan role `anon` — format benar.
- `SUPABASE_SERVICE_ROLE_KEY`: JWT legacy dengan role `service_role` — format benar.
- `GEMINI_API_KEY`: format key auth baru (bukan awalan `AIza`), tetapi berhasil diautentikasi oleh Gemini API (daftar model `200`).
- Uji `generateContent`: `gemini-flash-latest` → `404` (tidak ada di API `v1`); `gemini-3.5-flash` → berhasil (`OK`); `gemini-3.8-flash` → berhasil (`OK`); `gemini-2.5-flash` → `404` (tidak tersedia untuk pengguna baru).
- Tindakan: default model diubah ke `gemini-3.5-flash` di `lib/constants.ts`, `.env.example`, dan dokumentasi. Verifikasi live Supabase & aplikasi end-to-end tetap menunggu perbaikan URL Supabase.
- Pengguna melaporkan SQL terlalu panjang untuk ditempel di SQL Editor. Ditambahkan `scripts/setup-supabase.mjs` + perintah `npm run db:setup` (dependency `pg`) untuk menjalankan migration + seed langsung via `DATABASE_URL` (Session pooler), lengkap dengan verifikasi jumlah baris & RLS. Tanpa `DATABASE_URL`, script memberi petunjuk dan keluar dengan kode 1 (sudah diuji).
- Pengguna mengisi `.env.local`; ditemukan `Poject_URL` (salah ketik) berisi URL dashboard. Diperbaiki lokal menjadi `NEXT_PUBLIC_SUPABASE_URL=https://vqsghoqburxahahrupae.supabase.co`.
- `npm run db:setup` dijalankan live: berhasil, profiles 3, shipments 24, tracking_events 129, complaints 9, RLS 5/5.
- Build ulang + server produksi lokal (`next start -p 3100`) diuji dengan 28 pemeriksaan live: **28/28 LULUS** (tracking publik/owner, login customer/admin, dashboard, otorisasi 403/404 tanpa kebocoran, analytics, CSV, create/event/delete shipment, proteksi 409, chat Gemini 2 skenario, riwayat chat simpan/hapus). Bug live #20–#22 ditemukan dan diperbaiki selama proses ini.
- Baseline database setelah pengujian dibersihkan kembali: shipments 24, tracking_events 129, complaints 9, chat_messages 0. Detail hasil ada di `docs/TESTING.md` bagian C.2.
- Permintaan pengguna (24 Des 2026): memperjelas akun demo admin & customer. Ditambahkan panel **"Masuk cepat akun demo"** di `/login` (tiga kartu akun: Customer/Raka, Customer 2/Sinta, Admin/CS; klik untuk mengisi email+password otomatis, `aria-pressed`, status terisi). Diverifikasi live pada dev server: ketiga akun berhasil login dan dashboard masing-masing (`/dashboard`, `/admin`) ter-render.

## 8. Referensi Dokumen

- `README.md` — ringkasan, quick start, akun demo, scripts.
- `docs/PRD.md` — requirement.
- `docs/DATABASE.md` — skema & RLS.
- `docs/IMPLEMENTATION_PLAN.md` — status per fase.
- `docs/TESTING.md` — hasil uji & 14 skenario.
- `docs/AI_EVALUATION.md` — 13 skenario evaluasi AI.
- `docs/DEPLOYMENT.md` — langkah Vercel.
- `AGENTS.md` — aturan kontribusi.
