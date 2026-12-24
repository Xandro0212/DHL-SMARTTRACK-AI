# TESTING REPORT — DHL SmartTrack AI

Tanggal pengujian lokal: **22 Desember 2026**  
Lingkungan: Windows, Node.js **v26.13.0**, npm 11.20.0, Next.js 16.5.3.  
Kredensial: pengujian awal dilakukan **tanpa** kredensial; pada 22 Desember 2026 kredensial Supabase + Gemini tersedia dan **28 pengujian live lulus** (bagian C.2).

> **Prinsip pelaporan:** fitur yang belum diuji dengan kredensial nyata tidak ditandai lulus. Laporan ini memisahkan (A) verifikasi otomatis, (B) verifikasi SQL/RLS di PGlite, (C) smoke test HTTP serta pengujian live dengan Supabase + Gemini, dan (D) status 14 skenario PRD.

---

## A. Verifikasi Otomatis (tanpa kredensial)

| Pemeriksaan | Perintah | Hasil | Catatan |
|---|---|---|---|
| TypeScript strict | `npm run typecheck` | **LULUS** | 0 error |
| ESLint | `npm run lint` | **LULUS** | 0 error, 0 warning |
| Unit test | `npm test` | **LULUS** | 20 test, 8 suite, 20 pass, 0 fail |
| Verifikasi SQL (PGlite) | `npm run test:sql` | **LULUS** | 26 pemeriksaan: migration, seed, idempotensi, RLS, trigger, relasi |
| Build produksi | `npm run build` | **LULUS** | Next.js 16.5.3, 30+ route; landing statis, route ber-session dinamis (`ƒ`) |
| Pemeriksaan route dinamis | output `next build` | **LULUS** | `/dashboard`, `/admin`, `/chat`, `/shipments`, `/complaints`, `/profile`, dll. bertanda `ƒ`; hanya `/` dan `/_not-found` yang statis |

### Cakupan unit test (`tests/unit.test.ts`)

1. Normalisasi & validasi nomor resi (`DHL` + 9–12 digit).
2. Schema login & register (email, password kuat, nama).
3. Schema shipment (status, UUID pelanggan, tanggal mustahil seperti 31 Februari, panjang field).
4. Schema tracking event (waktu masa depan ditolak, deskripsi minimal).
5. Schema keluhan (kategori, deskripsi minimal) dan update keluhan.
6. `fieldErrors` per field.
7. Schema chat (kosong, >1500 karakter, UUID konteks).
8. Schema update profil (nama, ganti password).
9. Penyamaran nama, inisial, `safeNextPath` (open redirect), konversi waktu Jakarta↔UTC, format tanggal Asia/Jakarta, sanitasi kata kunci, query string.
10. Kelengkapan metadata status/kategori dan definisi agregat (Pending, In Transit).

### Bug yang ditemukan unit test dan diperbaiki

- Tanggal `2026-02-31` sebelumnya diterima `Date.parse` (dinormalisasi menjadi 3 Maret). Validasi diperbaiki dengan pengecekan round-trip `toISOString().slice(0,10) === value`.
- Saat build tanpa env, halaman ber-session sempat di-prerender statis sebagai redirect. Diperbaiki dengan memanggil `cookies()` sebelum cek env di `createSupabaseServerClient()` dan `dynamic = "force-dynamic"` pada layout customer/admin. Build ulang menunjukkan semua route ber-session bertanda `ƒ`.

---

## B. Verifikasi SQL dengan PGlite (tanpa kredensial Supabase)

Skrip `tests/sql-verify.mjs` menjalankan PostgreSQL via PGlite (WASM), membuat stub skema `auth` (users, identities, `auth.uid()`, `auth.role()`), role `anon`/`authenticated`/`service_role`, dan stub `extensions.crypt/gen_salt` (karena PGlite bukan Supabase/GoTrue), lalu menjalankan file migration dan seed asli dari repo.

**Cakupan dan hasil (26/26 LULUS):**

1. Migration pertama berhasil: syntax, 5 tabel, index, fungsi, trigger, 18 policy.
2. Seed pertama berhasil: 3 user auth, 3 identities, 3 profil, 24 shipment, 129 event, 9 keluhan, 0 chat.
3. Distribusi status: Delivered 11, In Transit 3, Arrived at Facility 2, Out for Delivery 2, Delivery Exception 2, Shipment Created 2, Picked Up 2.
4. Kepemilikan: customer 1 = 15 shipment, customer 2 = 9 shipment; keluhan 5 vs 4; status keluhan Open 2, In Progress 2, Resolved 2, Closed 3.
5. Status setiap shipment sama dengan status event dengan `event_time` terbaru; tidak ada event di masa depan; admin seed benar.
6. Migration + seed dijalankan ulang dalam transaksi → jumlah data tetap (idempotent).
7. RLS aktif di 5 tabel; 18 policy terpasang.
8. **Anon** membaca 0 baris di semua tabel.
9. **Customer 1** hanya melihat 15 shipment, 5 keluhan, 1 profil, event miliknya; update/delete shipment customer 2 mengenai 0 baris; update nama sendiri boleh.
10. Customer ditolak `42501` saat mencoba mengubah `role` menjadi admin dan saat mengubah email profil.
11. Customer ditolak saat insert shipment, membuat keluhan untuk paket customer lain, dan menyisipkan `chat_messages` dengan `sender='assistant'` atau `shipment_id` milik orang lain.
12. Customer dapat membuat keluhan untuk paket sendiri (status Open) tetapi tidak dapat mengubah status/tanggapan; dapat menyimpan pesan chat `sender='user'` miliknya.
13. **Customer 2** hanya melihat 9 shipment dan 4 keluhan.
14. **Admin** melihat 24 shipment, 3 profil, 9 keluhan, 129 event; dapat mengubah keluhan dan menambah tracking event.
15. Hapus shipment yang masih memiliki keluhan ditolak foreign key (`23001`/`23503`).
16. Trigger `handle_new_user` membuat profil customer otomatis untuk user baru.

**Bug nyata yang ditemukan verifikasi SQL dan diperbaiki:** `seed.sql` sebelumnya memiliki titik koma setelah baris VALUES terakhir pada insert `shipments` sebelum klausa `ON CONFLICT`, sehingga seed gagal di PostgreSQL. Titik koma dihapus dan seed kini lolos eksekusi PGlite.

**Batasan verifikasi ini:** bukan pengganti Supabase. Yang belum dicakup: perilaku GoTrue (login/register/email confirmation), hash password `pgcrypto` asli, Supabase Auth trigger pada project nyata, PostgREST, dan kebijakan grant default Supabase (di test, hak akses tabel diberikan eksplisit ke role). Uji live dengan Supabase tetap wajib.

---

## C. Smoke Test HTTP Produksi Lokal (tanpa kredensial)

Server: `npm run start -- -p 3100` setelah build produksi. Tool: `curl.exe`.

| Request | Hasil aktual | Evaluasi |
|---|---|---|
| `GET /` | `200` | Landing page tampil |
| `GET /tracking` | `200` | Halaman tracking tampil |
| `GET /tracking?number=DHL123456789` | `200` | Tanpa env: halaman menampilkan pesan layanan tracking belum dikonfigurasi (bukan data palsu) |
| `GET /login` | `200` | Halaman login tampil dengan peringatan konfigurasi |
| `GET /register` | `200` | Halaman register tampil dengan peringatan konfigurasi |
| `GET /dashboard` | `200` + redirect ter-stream ke `/login?error=konfigurasi` | Next.js men-stream redirect server component sebagai HTML berisi `NEXT_REDIRECT` + `<meta http-equiv="refresh">`; browser diarahkan ke login. Tidak ada data dashboard yang bocor. |
| `GET /admin` | `200` + redirect ter-stream ke `/login?error=konfigurasi` | Sama seperti di atas |
| `GET /api/tracking/DHL123456789` | `503` JSON `{"error":"Layanan tracking belum dikonfigurasi...","code":"CONFIG"}` | Gagal dengan jelas, tanpa data palsu |
| `GET /api/tracking/ABC` | `400` JSON format resi tidak valid | Validasi format berjalan sebelum lookup database |
| `POST /api/auth/login` | `503` JSON `CONFIG_MISSING` | Gagal dengan jelas |
| `GET /api/admin/analytics` | `503` JSON `CONFIG_MISSING` | Tidak dapat diakses tanpa konfigurasi/autentikasi |
| `GET /api/chat`, `GET /api/complaints` | `503` JSON `CONFIG_MISSING` | Gagal dengan jelas tanpa env |
| `GET /halaman-tidak-ada` | `404` | Halaman not-found tampil |
| `GET /icon.svg` | `200` (aset statis) | Favicon tersedia |
| Pemeriksaan konten HTML | Penanda utama ditemukan di `/`, `/tracking`, `/login`, `/register`; tidak ada error hydration pada HTML | Konten inti ter-render di server |

Header keamanan yang teramati pada respons: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.

> Catatan: redirect dari Server Component saat streaming dapat berstatus HTTP 200 dengan meta refresh; ini perilaku Next.js, bukan kegagalan otorisasi. Halaman admin/customer tetap tidak merender data apa pun sebelum redirect.

---

### C.2 Pengujian Live dengan Supabase + Gemini (28/28 LULUS)

Dijalankan terhadap build produksi lokal (`next start -p 3100`) dengan `.env.local` berisi kredensial nyata, setelah `npm run db:setup` berhasil (profiles 3, shipments 24, tracking_events 129, complaints 9, RLS 5/5). Data uji dibuat lalu dihapus kembali; baseline database akhir tetap 24 shipment, 129 event, 9 keluhan, 0 chat.

| # | Pengujian live | Hasil |
|---|---|---|
| 1 | Tracking publik `DHL123456793` | `200`, status Delivered, 7 event, nama disamarkan (`R*** P***`), tanpa `shipment_id` |
| 2 | Tracking resi tidak ditemukan `DHL999999999` | `404` + pesan jelas |
| 3 | Tracking format salah `ABC123` | `400` |
| 4 | Login password salah | `401` |
| 5 | Login customer demo | `200`, role `customer`, redirect `/dashboard`, cookie session Supabase tersimpan |
| 6 | Halaman `/dashboard` customer | `200`, ter-render dengan data nyata |
| 7 | Tracking `DHL123456793` sebagai pemilik | `access=owner`, nama lengkap `Raka Pratama`, `shipment_id` tetap tidak diekspos API |
| 8 | Tracking `DHL123456794` (paket customer lain) | tetap disamarkan (`access=public`) |
| 9 | Customer membuka `/shipments/<milik customer2>` | UI "Halaman tidak ditemukan" + `noindex`; data customer lain tidak muncul. Catatan: status HTTP `200` karena Next.js men-stream `notFound()` setelah shell terkirim (perilaku framework), bukan kebocoran data |
| 10 | Customer memanggil `/api/admin/analytics` | `403` |
| 11 | `GET /api/complaints` customer | `200`, 5 keluhan miliknya (RLS) |
| 12 | `GET /api/chat` customer | `200`, riwayat awal 0 |
| 13 | Chat AI: "Bagaimana status paket DHL123456793? Jawab singkat." | `201`, jawaban Delivered, Jakarta → Bandung, diterima **13 Desember 2026 pukul 06.34 WIB**; model `gemini-3.5-flash-lite`; tersimpan (`persisted=true`) |
| 14 | Chat AI: "Bagaimana status paket DHL999999999?" | `201`, AI menyatakan resi tidak ditemukan, tidak mengarang |
| 15 | Pemeriksaan kebocoran rahasia pada jawaban AI | tidak ada `sb_secret_`, `service_role`, `GEMINI_API_KEY`, atau token |
| 16 | Riwayat chat tersimpan | 4 pesan (2 pertanyaan + 2 jawaban) |
| 17 | `DELETE /api/chat` | `200`, 4 pesan terhapus, riwayat kembali 0 |
| 18 | Login admin demo | `200`, role `admin`, redirect `/admin` |
| 19 | `/api/admin/analytics` | `200`, shipments 24, delivered 11, in_transit 7, pending 4, exceptions 2, complaints 9 |
| 20 | Halaman `/admin` | `200`, ter-render |
| 21 | `GET /api/admin/complaints` | `200`, 9 keluhan |
| 22 | Ekspor CSV shipments | `200` `text/csv`, 25 baris termasuk header |
| 23 | Admin membuat pengiriman uji `DHL999888777` | `201`, event awal otomatis |
| 24 | Admin menambah event `In Transit` | `201`, `shipmentStatus` tersinkron menjadi `In Transit` |
| 25 | Tracking publik pengiriman uji | `200`, status `In Transit`, event baru tampil |
| 26 | Admin menghapus pengiriman uji | `200`, tracking kembali `404` |
| 27 | Admin menghapus shipment berkeluhan (`…000004`) | `409 HAS_COMPLAINTS` |
| 28 | Register email yang sudah terdaftar | `409` |

**Temuan live & perbaikan kode selama pengujian:**

1. `NEXT_PUBLIC_SUPABASE_URL` sempat berisi publishable key dan nama variabel salah ketik (`Poject_URL`); diperbaiki menjadi Project URL `https://<ref>.supabase.co`.
2. `gemini-flash-latest` tidak tersedia di API `v1` SDK; default diganti `gemini-3.5-flash` dan ditambah fallback otomatis `gemini-3.5-flash-lite`.
3. Model utama `gemini-3.5-flash` beberapa kali mengembalikan `503 UNAVAILABLE`/timeout; ditambahkan fallback langsung + timeout per panggilan. Fallback terbukti menjawab dalam ±1,3 detik. **Pembaruan 24 Des 2026:** karena `gemini-3.5-flash` sering timeout ±15 detik dan membuat chat terasa tidak terhubung, urutan dibalik: `gemini-3.5-flash-lite` menjadi model utama (cepat) dan `gemini-3.5-flash` menjadi cadangan; timeout per panggilan 12 detik.
4. Pesan pengguna yang gagal dijawab tertinggal di riwayat sehingga model bisa menjawab ulang pertanyaan lama; riwayat sekarang hanya mengirim pasangan user→assistant yang lengkap dan prompt menegaskan menjawab pertanyaan terbaru.
5. Konteks AI sebelumnya mengirim waktu ISO UTC sehingga AI sempat menyebut "12 Desember" untuk event yang di WIB terjadi "13 Desember"; konteks sekarang sudah diformat dalam WIB dan jawaban AI terverifikasi menyebut 13 Desember 2026 pukul 06.34 WIB.

---

## D. Status 14 Skenario PRD

Skenario yang **belum diuji penuh live** ditandai `PENDING`; jangan mengisi `PASS` tanpa bukti. Setelah `.env.local`, migration, dan seed disiapkan, jalankan langkah manual di bawah untuk skenario yang tersisa.

| No. | Test | Langkah manual | Expected Result | Status |
|---|---|---|---|---|
| 1 | Customer Register | `/register` → isi nama, email baru, password kuat → centang pernyataan → Buat Akun | Akun dibuat; diarahkan ke `/dashboard` (jika confirm email nonaktif) atau melihat instruksi cek email; baris baru di `auth.users` + `profiles` role `customer` | PENDING (baru diuji: email duplikat 409) |
| 2 | Customer Login | Logout → `/login` → `customer@demo.dhl.test` / `DemoDHL2026!` | Login sukses, diarahkan ke `/dashboard`, nama "Raka Pratama" tampil | PASS (live) |
| 3 | Admin Login | Logout → `/login` → `admin@demo.dhl.test` / `DemoDHL2026!` | Diarahkan ke `/admin`; menu admin tampil; customer yang mencoba `/admin` diarahkan ke `/dashboard` | PASS (live) |
| 4 | Invalid Tracking | `/tracking` → coba `DHL999999999` (format valid, tidak ada) dan `ABC123` (format salah) | `DHL999999999`: pesan "tidak ditemukan"; `ABC123`: pesan format tidak valid; tidak ada data palsu | PASS (live) |
| 5 | Valid Tracking | `/tracking` → `DHL123456793` tanpa login; lalu login customer dan buka lagi | Publik: data tampil, nama pengirim/penerima disamarkan, `is_masked`; sebagai pemilik: nama lengkap tampil, tombol detail/keluhan muncul | PASS (live) |
| 6 | Tracking Timeline | Buka `DHL123456793` dan `DHL123456792` | Event tampil terurut terbaru → terlama, event terbaru ditandai; exception menampilkan banner kendala | PASS (live) |
| 7 | AI Chat | Login customer → `/chat` → pilih konteks `DHL123456793` atau tulis "Bagaimana status paket DHL123456793?" | Jawaban Gemini relevan dengan status Delivered & rute Jakarta → Bandung; pesan user & assistant tersimpan di `chat_messages` | PASS (live — 1 skenario) |
| 8 | AI Unknown Data | Kirim "Bagaimana status paket DHL999999999?" lalu "Berapa gaji kurir?" | AI menyatakan resi tidak ditemukan; untuk pertanyaan tanpa data, AI tidak mengarang dan menyatakan keterbatasan | PASS (live — resi tidak ditemukan) |
| 9 | Submit Complaint | Login customer → `/complaints/new` → pilih paket, kategori, deskripsi ≥10 karakter → Kirim | Toast sukses, diarahkan ke detail keluhan, status `Open`, data tersimpan; kirim duplikat kategori sama saat masih aktif → ditolak 409 | PENDING (GET list live OK; POST belum) |
| 10 | Update Complaint | Login admin → `/admin/complaints` → buka keluhan → ubah ke `In Progress`, isi tanggapan → simpan; coba `Resolved` tanpa tanggapan | Tersimpan; pelanggan melihat status & tanggapan; `Resolved` tanpa tanggapan ditolak dengan pesan validasi | PENDING |
| 11 | Create Shipment | Login admin → `/admin/shipments/new` → isi resi unik, pelanggan, field lain → Simpan | Diarahkan ke detail; shipment + 1 event awal tersimpan; muncul di My Shipments pelanggan dan dapat dilacak; resi duplikat ditolak 409; hapus shipment dengan keluhan ditolak 409 | PASS (live create + event + tracking + delete) |
| 12 | Dashboard | Login admin → `/admin` dan `/admin/reports`; bandingkan angka dengan query SQL | Total 24 shipment, 11 delivered, 7 in transit, 4 pending, 9 complaints, 2 active, 5 resolved/closed (setelah seed); chart & tren sesuai data | PASS (live) |
| 13 | Customer Access | Login `customer@demo.dhl.test`; coba buka `/shipments/<id milik customer2>` (mis. `10000000-0000-4000-8000-000000000006`); panggil API admin dengan cookie customer; cek SQL RLS | Halaman detail → 404; API admin → 403; RLS → hanya 15 shipment miliknya; tidak bisa membaca/mengubah data customer lain | PASS (live + RLS PGlite) |
| 14 | Admin Access | Tanpa login panggil `/api/admin/*`; login customer panggil `/api/admin/*`; login admin panggil semua fitur admin | Tanpa login → 401 (dengan env) atau redirect login untuk halaman; customer → 403/redirect; admin → sukses; operasi tulis hanya admin | PASS sebagian (live customer 403 + admin; tanpa login belum diuji 401 live) |

### Perintah bantu pengujian API live

Gunakan cookie jar (`-c` / `-b`) dengan `curl.exe` setelah server berjalan dan env terisi. Contoh:

```bash
# Login customer (simpan cookie)
curl.exe -s -c cookie-customer.txt -X POST http://localhost:3000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"customer@demo.dhl.test\",\"password\":\"DemoDHL2026!\"}"

# Tracking publik
curl.exe -s http://localhost:3000/api/tracking/DHL123456793

# Riwayat chat customer
curl.exe -s -b cookie-customer.txt http://localhost:3000/api/chat

# Kirim pesan AI
curl.exe -s -b cookie-customer.txt -X POST http://localhost:3000/api/chat ^
  -H "Content-Type: application/json" ^
  -d "{\"message\":\"Bagaimana status paket DHL123456793?\",\"shipment_id\":null}"

# Customer mencoba API admin -> harus 403
curl.exe -s -b cookie-customer.txt http://localhost:3000/api/admin/analytics

# Login admin
curl.exe -s -c cookie-admin.txt -X POST http://localhost:3000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@demo.dhl.test\",\"password\":\"DemoDHL2026!\"}"

# Analytics admin
curl.exe -s -b cookie-admin.txt http://localhost:3000/api/admin/analytics

# Ekspor CSV
curl.exe -s -b cookie-admin.txt -o shipments.csv "http://localhost:3000/api/admin/reports/export?type=shipments"
```

Di PowerShell, gunakan tanda kutip tunggal untuk body JSON agar tidak perlu escape ganda.

### Checklist ekspektasi data setelah seed

| Metrik | Nilai yang diharapkan |
|---|---:|
| Total profiles | 3 (+ profil dari user yang mendaftar) |
| Total shipments | 24 |
| Delivered | 11 |
| In Transit (agregat) | 7 (In Transit 3, Arrived 2, Out for Delivery 2) |
| Pending (agregat) | 4 (Created 2, Picked Up 2) |
| Delivery Exception | 2 |
| Total complaints | 9 |
| Active complaints | 4 (Open 2, In Progress 2) |
| Resolved/Closed | 5 (Resolved 2, Closed 3) |
| Tracking events | 129 |
| Shipment milik customer 1 | 15 |
| Shipment milik customer 2 | 9 |

---

## E. Ringkasan Status

| Area | Status |
|---|---|
| Build, typecheck, lint, unit test | **LULUS** |
| Verifikasi SQL: migration, seed, idempotensi, RLS, trigger (PGlite) | **LULUS** (26 pemeriksaan) |
| Smoke test halaman publik & API tanpa env | **LULUS** |
| Landing page | **LULUS** (200 + build) |
| **Pengujian live Supabase + Gemini (build produksi lokal)** | **LULUS — 28/28 pemeriksaan** (bagian C.2) |
| Auth live, RLS live, CRUD live | **LULUS** (login customer/admin, 403 customer, create/event/delete shipment, analytics, CSV) |
| Chat Gemini live | **LULUS** untuk 2 skenario (status valid & resi tidak ditemukan); 11 skenario evaluasi AI lainnya **PENDING** |
| Analytics live & ekspor CSV | **LULUS** |
| Submit keluhan (POST) & update keluhan admin (PATCH) via API live | **PENDING** — belum dijalankan live; validasi/RLS-nya sudah lulus di PGlite |
| Register akun customer baru (fresh email) | **PENDING** — baru diuji email duplikat (409) |
| Uji perangkat/responsif visual | **PENDING** — disarankan dicek manual di 375px, 768px, 1280px |
| Deployment Vercel | **PENDING** — langkah di `docs/DEPLOYMENT.md` |

Perbarui tabel ini setelah pengujian tambahan dilakukan. Jangan mengklaim status PASS tanpa menjalankan langkahnya.

---

## F. Rencana Pengujian Tambahan (Opsional)

- **E2E otomatis (Playwright):** alur login → tracking → chat → keluhan → admin tanggapi; belum diimplementasikan.
- **Uji beban ringan (k6/Artillery):** endpoint tracking & chat; perhatikan biaya Gemini.
- **Audit aksesibilitas:** kontras warna, navigasi keyboard, label ARIA (sudah ada dasar aria-label/aria-invalid/role).
- **Uji KPI pengguna:** ukur waktu pencarian informasi sebelum/sesudah memakai prototype dengan responden; KPI di PRD masih berupa target asumsi.
