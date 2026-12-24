# DEPLOYMENT — DHL SmartTrack AI (Vercel)

Panduan deploy ke Vercel. Langkah di bawah belum dijalankan di lingkungan pengembangan (tidak ada akun/kredensial Vercel).

---

## 1. Persiapan Supabase Produksi

Anda dapat memakai project Supabase yang sama dengan development (cukup untuk prototype) atau project terpisah.

1. Buat project di [supabase.com](https://supabase.com) (region terdekat, mis. Singapore).
2. Buka **SQL Editor**, jalankan `supabase/migrations/20261222000000_init_smarttrack.sql`.
3. Jalankan `supabase/seed.sql`.
4. Catat dari **Project Settings → API**:
   - Project URL
   - `anon` public key
   - `service_role` secret key (jangan dibagikan)
5. **Authentication → URL Configuration**:
   - Site URL: `https://<domain-vercel-anda>`
   - Redirect URLs: `https://<domain-vercel-anda>/auth/callback`
   - (Opsional) pertahankan `http://localhost:3000/auth/callback` untuk development.
6. **Authentication → Providers → Email**:
   - Untuk demo tanpa email: nonaktifkan **Confirm email**.
   - Jika aktif: pastikan email template mengarah ke `{{ .SiteURL }}/auth/callback?code={{ .TokenHash }}` atau gunakan konfigurasi PKCE default Supabase; pengguna harus mengonfirmasi email sebelum login.

> Akun demo dari seed sudah memiliki `email_confirmed_at`, jadi bisa langsung login. Ganti password demo atau hapus akun demo sebelum memakai data nyata.

## 2. Gemini API

1. Buat API key di Google AI Studio.
2. Pastikan model yang dipakai tersedia untuk key tersebut.
3. Default aplikasi: `gemini-3.5-flash-lite` (cepat, tersedia di API `v1`), fallback `gemini-3.5-flash`. Override dengan env `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` bila perlu.
4. Batasi penggunaan/biaya di Google Cloud bila project dipakai publik.

## 3. GitHub

```bash
git init
git add .
git commit -m "feat: DHL SmartTrack AI prototype"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Pastikan sebelum push:

- `.env.local` **tidak** ikut ter-commit (`.gitignore` sudah mengabaikan `.env*` kecuali `.env.example`).
- Tidak ada API key di source code atau riwayat git.
- `npm run check` lulus.

## 4. Vercel

### Opsi A — Dashboard

1. Buka [vercel.com/new](https://vercel.com/new) → import repository GitHub.
2. Framework preset: **Next.js** (terdeteksi otomatis). Build command `npm run build`, output default.
3. Tambahkan **Environment Variables** untuk Production, Preview, dan Development:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (sensitif) |
| `GEMINI_API_KEY` | API key Gemini (sensitif) |
| `GEMINI_MODEL` (opsional) | `gemini-3.5-flash-lite` atau model lain yang tersedia |
| `GEMINI_FALLBACK_MODEL` (opsional) | `gemini-3.5-flash` |

4. Klik **Deploy**.
5. Setelah selesai, salin domain produksi, lalu perbarui **Site URL** dan **Redirect URLs** di Supabase seperti langkah 1.5.
6. Redeploy bila environment variables diubah.

### Opsi B — Vercel CLI

```bash
npm i -g vercel
vercel login
vercel link
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add GEMINI_API_KEY production
vercel env add GEMINI_MODEL production   # opsional
vercel --prod
```

## 5. Verifikasi Produksi

Lakukan setelah deploy (ubah `BASE_URL`):

1. `GET $BASE_URL/` → landing page tampil, tidak ada error console.
2. `GET $BASE_URL/tracking` → masukkan `DHL123456793` → data tampil, timeline tampil.
3. Login `customer@demo.dhl.test` → dashboard menampilkan ringkasan paket.
4. Login `admin@demo.dhl.test` → `/admin` menampilkan KPI dari database, chart tampil.
5. `/chat` → kirim pertanyaan tentang `DHL123456793` → jawaban Gemini relevan dan tersimpan; muat ulang halaman → riwayat tetap ada.
6. `POST /api/chat` tanpa cookie → `401`; customer memanggil `/api/admin/analytics` → `403`; tanpa login `/admin` → diarahkan ke login.
7. Buat keluhan sebagai customer → tanggapi sebagai admin → cek perubahan di sisi customer.
8. Tambah pengiriman sebagai admin → cek muncul di tracking publik dan My Shipments pelanggan.
9. Unduh CSV dari `/admin/reports` → file terbuka benar di Excel (UTF-8 BOM).
10. Uji tampilan mobile (375px) dan desktop.

Checklist lengkap: `docs/TESTING.md` dan `docs/AI_EVALUATION.md`.

## 6. Catatan Operasional

- **Runtime:** route handler chat memakai Node.js runtime dan `maxDuration = 60` detik untuk memberi waktu panggilan Gemini. Pastikan paket Vercel Anda mengizinkan durasi tersebut; bila tidak, kurangi `maxDuration` di `app/api/chat/route.ts`.
- **Rate limit:** limiter chat saat ini in-memory per instance serverless. Di produksi dengan banyak instance, pertimbangkan Redis/Upstash untuk batas global (dan penguncian penyalahgunaan API key Gemini).
- **Biaya:** Gemini dan Supabase dapat menimbulkan biaya di luar kuota gratis. Pantau penggunaan.
- **Log:** error Supabase/Gemini dicatat di server (`console.error`), tidak dikirim mentah ke pengguna. Gunakan Vercel Logs untuk investigasi.
- **Backup:** aktifkan backup Supabase sebelum menyimpan data penting.
- **Rotasi kunci:** bila service role/Gemini key bocor, segera rotasi di dashboard masing-masing dan perbarui env Vercel.

## 7. Rollback

- Vercel: buka **Deployments** → pilih deployment stabil sebelumnya → **Promote to Production** / **Rollback**.
- Database: migration bersifat additive dan idempotent. Untuk rollback skema, siapkan migration terpisah yang menghapus objek dengan hati-hati (belum disediakan). Backup Supabase sebelum perubahan besar.
- Jika perubahan env menyebabkan kegagalan, perbaiki nilai di Vercel lalu redeploy.

## 8. Keamanan Pasca-Deploy

- Jangan membagikan akun admin demo kepada publik tanpa mengganti password.
- Batasi akses SQL Editor/service role hanya untuk pengelola.
- Pastikan `SUPABASE_SERVICE_ROLE_KEY` dan `GEMINI_API_KEY` **tidak** berawalan `NEXT_PUBLIC_`.
- Periksa ulang RLS dengan query di `docs/DATABASE.md` bagian 9.
