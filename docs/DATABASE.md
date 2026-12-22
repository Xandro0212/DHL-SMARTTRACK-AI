# DATABASE — DHL SmartTrack AI

Database: **Supabase PostgreSQL**. Skema dibuat oleh `supabase/migrations/20261222000000_init_smarttrack.sql`, data demo oleh `supabase/seed.sql`. Keduanya **idempotent** dan aman dijalankan ulang.

---

## 1. Entity Relationship Diagram

```text
auth.users (Supabase Auth)
   │ 1
   │ on delete cascade
   ▼ 1
profiles (id, full_name, email, role, created_at)
   │ 1                              │ 1                         │ 1
   ├──────────────< shipments >─────┤                           │
   │                 │ 1            │                           │
   │                 ├──< tracking_events (cascade)             │
   │                 ├──< complaints (restrict)                 │
   │                 └──< chat_messages (shipment_id nullable, set null)
   │                                 │                           │
   └────────────────< complaints >───┘ (customer_id, restrict)  │
   └────────────────< chat_messages >────────────────────────────┘ (customer_id, cascade)

profiles 1 ──< shipments 1 ──< tracking_events
profiles 1 ──< complaints >── 1 shipments
profiles 1 ──< chat_messages >── 0..1 shipments
```

---

## 2. Tabel

### 2.1 `public.profiles`

| Kolom | Tipe | Constraint |
|---|---|---|
| `id` | `uuid` | PK, FK → `auth.users(id)` `ON DELETE CASCADE` |
| `full_name` | `text` | NOT NULL, `char_length(btrim(full_name)) BETWEEN 2 AND 100` |
| `email` | `text` | NOT NULL |
| `role` | `text` | NOT NULL, DEFAULT `'customer'`, CHECK `IN ('customer','admin')` |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT `now()` |

Profil dibuat otomatis oleh trigger `on_auth_user_created` saat user mendaftar melalui Supabase Auth.

### 2.2 `public.shipments`

| Kolom | Tipe | Constraint |
|---|---|---|
| `id` | `uuid` | PK, DEFAULT `gen_random_uuid()` |
| `tracking_number` | `text` | NOT NULL, UNIQUE, CHECK `~ '^DHL[0-9]{9,12}$'` |
| `customer_id` | `uuid` | NOT NULL, FK → `profiles(id)` `ON DELETE RESTRICT` |
| `sender_name` | `text` | NOT NULL, panjang 2–100 |
| `receiver_name` | `text` | NOT NULL, panjang 2–100 |
| `origin` | `text` | NOT NULL, panjang 2–100 |
| `destination` | `text` | NOT NULL, panjang 2–100 |
| `status` | `text` | NOT NULL, DEFAULT `'Shipment Created'`, CHECK 7 status |
| `estimated_delivery` | `date` | nullable |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT `now()` |
| `updated_at` | `timestamptz` | NOT NULL, DEFAULT `now()`, diisi trigger |

Status yang diizinkan:

`Shipment Created`, `Picked Up`, `In Transit`, `Arrived at Facility`, `Out for Delivery`, `Delivered`, `Delivery Exception`.

### 2.3 `public.tracking_events`

| Kolom | Tipe | Constraint |
|---|---|---|
| `id` | `uuid` | PK, DEFAULT `gen_random_uuid()` |
| `shipment_id` | `uuid` | NOT NULL, FK → `shipments(id)` `ON DELETE CASCADE` |
| `location` | `text` | NOT NULL, panjang 2–100 |
| `status` | `text` | NOT NULL, CHECK 7 status yang sama |
| `description` | `text` | NOT NULL, panjang 5–500 |
| `event_time` | `timestamptz` | NOT NULL, DEFAULT `now()` |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT `now()` |

### 2.4 `public.complaints`

| Kolom | Tipe | Constraint |
|---|---|---|
| `id` | `uuid` | PK, DEFAULT `gen_random_uuid()` |
| `customer_id` | `uuid` | NOT NULL, FK → `profiles(id)` `ON DELETE RESTRICT` |
| `shipment_id` | `uuid` | NOT NULL, FK → `shipments(id)` `ON DELETE RESTRICT` |
| `category` | `text` | NOT NULL, CHECK 5 kategori |
| `description` | `text` | NOT NULL, panjang 10–2000 |
| `status` | `text` | NOT NULL, DEFAULT `'Open'`, CHECK `Open/In Progress/Resolved/Closed` |
| `admin_response` | `text` | nullable, maks. 3000 karakter |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT `now()` |
| `updated_at` | `timestamptz` | NOT NULL, DEFAULT `now()`, diisi trigger |

Kategori: `Delayed Delivery`, `Package Not Received`, `Damaged Package`, `Incorrect Delivery`, `Other Issues`.

### 2.5 `public.chat_messages`

| Kolom | Tipe | Constraint |
|---|---|---|
| `id` | `uuid` | PK, DEFAULT `gen_random_uuid()` |
| `customer_id` | `uuid` | NOT NULL, FK → `profiles(id)` `ON DELETE CASCADE` |
| `shipment_id` | `uuid` | nullable, FK → `shipments(id)` `ON DELETE SET NULL` |
| `sender` | `text` | NOT NULL, CHECK `IN ('user','assistant')` |
| `message` | `text` | NOT NULL, panjang 1–8000 (pesan pengguna dibatasi 1500 di API) |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT `now()` |

---

## 3. Index

| Tabel | Index |
|---|---|
| `shipments` | `tracking_number`, `customer_id`, `(customer_id, created_at desc)`, `status`, `created_at desc`, `estimated_delivery` |
| `tracking_events` | `shipment_id`, `(shipment_id, event_time desc)`, `status`, `created_at desc` |
| `complaints` | `customer_id`, `shipment_id`, `status`, `category`, `created_at desc` |
| `chat_messages` | `customer_id`, `shipment_id`, `(customer_id, created_at desc)`, `created_at desc` |

`tracking_number` juga memiliki unique constraint (index unik). Index tambahan `shipments_tracking_number_idx` dibuat eksplisit sesuai PRD.

---

## 4. Fungsi & Trigger

| Objek | Jenis | Fungsi |
|---|---|---|
| `public.set_updated_at()` | trigger function | Mengisi `NEW.updated_at = now()` pada UPDATE `shipments` dan `complaints`. |
| `public.is_admin()` | SQL function, `SECURITY DEFINER`, `STABLE` | `true` bila `auth.uid()` memiliki profil `role = 'admin'`. Dipakai policy RLS tanpa rekursi. |
| `public.handle_new_user()` | trigger function, `SECURITY DEFINER` | Insert profil otomatis dari `raw_user_meta_data.full_name` / email saat baris baru di `auth.users`. |
| `public.prevent_profile_privilege_change()` | trigger function, `SECURITY DEFINER` | Menolak perubahan `role` atau `email` profil oleh selain admin / service role / SQL Editor. |
| `on_auth_user_created` | trigger di `auth.users` | AFTER INSERT → `handle_new_user()`. |
| `profiles_protect_privileges` | trigger di `profiles` | BEFORE UPDATE → `prevent_profile_privilege_change()`. |
| `shipments_set_updated_at`, `complaints_set_updated_at` | trigger | BEFORE UPDATE → `set_updated_at()`. |

Catatan keamanan: `prevent_profile_privilege_change` mengizinkan perubahan bila `auth.role()` bernilai `service_role` atau `NULL` (SQL Editor/koneksi langsung). Request `authenticated`/`anon` non-admin ditolak dengan `42501`.

---

## 5. Row Level Security (RLS)

RLS diaktifkan pada kelima tabel. `anon` tidak memiliki policy SELECT langsung terhadap tabel mana pun.

### Matriks akses (`authenticated`)

| Tabel | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | own atau admin | own, `role = 'customer'` | own atau admin (role/email dilindungi trigger) | — (via cascade auth user) |
| `shipments` | own (`customer_id = auth.uid()`) atau admin | admin only | admin only | admin only |
| `tracking_events` | admin, atau event milik shipment sendiri | admin only | admin only | admin only |
| `complaints` | own atau admin | own untuk shipment sendiri, atau admin | admin only | admin only |
| `chat_messages` | own atau admin | own, `sender = 'user'`, `shipment_id` null/own | — | own atau admin |

Detail policy:

- **profiles**: `profiles_select_own_or_admin`, `profiles_insert_own`, `profiles_update_own_or_admin`.
- **shipments**: `shipments_select_own_or_admin`, `shipments_insert_admin`, `shipments_update_admin`, `shipments_delete_admin`.
- **tracking_events**: `tracking_events_select_related`, `tracking_events_insert_admin`, `tracking_events_update_admin`, `tracking_events_delete_admin`.
- **complaints**: `complaints_select_own_or_admin`, `complaints_insert_own_or_admin`, `complaints_update_admin`, `complaints_delete_admin`.
- **chat_messages**: `chat_messages_select_own_or_admin`, `chat_messages_insert_user`, `chat_messages_delete_own_or_admin`.

### Mengapa tidak ada policy insert `sender = 'assistant'`?

Agar client tidak dapat memalsukan jawaban AI. Jawaban assistant disimpan oleh Route Handler `/api/chat` memakai **service role** setelah user terautentikasi dan Gemini berhasil menjawab. Pesan pengguna tetap disimpan memakai session pengguna sehingga RLS tetap berlaku.

### Tracking publik

`anon` tidak dapat membaca `shipments` langsung. Endpoint `GET /api/tracking/[trackingNumber]` melakukan lookup di server dengan service role lalu **hanya mengembalikan field yang aman**:

- Publik: `tracking_number`, `status`, `origin`, `destination`, `estimated_delivery`, timestamp, event; `sender_name`/`receiver_name` **disamarkan** (`R*** P***`), `access = "public"`, `is_masked = true`.
- Pemilik terautentikasi: nama lengkap, `access = "owner"`.
- Admin: nama lengkap, `access = "admin"`.
- `customer_id` tidak pernah dikembalikan. `shipment_id` hanya disertakan untuk pemilik/admin dan dihapus dari respons API publik.

---

## 6. Sinkronisasi Status Pengiriman

Status shipment dan tracking event harus konsisten:

1. **Create shipment** (`POST /api/admin/shipments`) menyisipkan event awal di kota asal dengan status yang dipilih. Bila insert event gagal, shipment di-rollback.
2. **Edit shipment** (`PATCH /api/admin/shipments/[id]`): bila `status` berubah, event baru otomatis dibuat di kota tujuan dengan waktu sekarang.
3. **Tambah/edit/hapus event** memanggil `syncShipmentStatus()` (`lib/admin-shipments.ts`): status shipment di-set ke status event dengan `event_time` paling akhir. Bila tidak ada event tersisa, status shipment dipertahankan.
4. **Hapus shipment** ditolak (`409 HAS_COMPLAINTS`) bila masih ada baris `complaints` yang mereferensikan shipment. Event tracking ikut terhapus (cascade); referensi di `chat_messages` menjadi `NULL`.

---

## 7. Seed Data

`supabase/seed.sql` membuat:

- 3 user di `auth.users` + `auth.identities` dengan password `DemoDHL2026!` (bcrypt via `extensions.crypt`, cost 10), `email_confirmed_at = now()`.
- 3 profil (1 admin, 2 customer).
- 24 shipment (ID deterministik `10000000-0000-4000-8000-000000000001` … `…024`), 15 milik Raka Pratama dan 9 milik Sinta Maharani.
- 129 tracking event (ID deterministik `20000000-…`) dengan waktu relatif terhadap `now()`.
- 9 keluhan (ID deterministik `30000000-…`) dengan status Open (2), In Progress (2), Resolved (2), Closed (3).

Distribusi status shipment:

| Status | Jumlah |
|---|---:|
| Delivered | 11 |
| In Transit | 3 |
| Arrived at Facility | 2 |
| Out for Delivery | 2 |
| Delivery Exception | 2 |
| Shipment Created | 2 |
| Picked Up | 2 |
| **Total** | **24** |

Cakupan bulan (relatif terhadap tanggal seed dijalankan): 6 bulan terakhir terisi (Jul–Des 2026 berdasarkan tanggal proyek).

### Akun demo

| Role | Email | Password |
|---|---|---|
| admin | `admin@demo.dhl.test` | `DemoDHL2026!` |
| customer | `customer@demo.dhl.test` | `DemoDHL2026!` |
| customer | `customer2@demo.dhl.test` | `DemoDHL2026!` |

Semua nama, email, dan nomor resi adalah data dummy.

---

## 8. Cara Menjalankan

### Opsi A — Otomatis via `npm run db:setup` (disarankan bila SQL terlalu panjang untuk ditempel)

1. Di Supabase Dashboard, klik **Connect** → **Connection string** → pilih **Session pooler**.
2. Salin URI dan ganti `[YOUR-PASSWORD]` dengan password database.
3. Tambahkan ke `.env.local` (jangan di-commit):
   ```env
   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
4. Jalankan:
   ```bash
   npm run db:setup
   ```
5. Script `scripts/setup-supabase.mjs` akan menghubungkan diri ke PostgreSQL Supabase, menjalankan migration lalu seed, dan menampilkan jumlah baris + status RLS.

> Jika password mengandung karakter khusus (`@`, `#`, `:`, `/`, `?`), gunakan bentuk URL-encoded. Script tidak menampilkan atau menyimpan password ke mana pun.

### Opsi B — Supabase SQL Editor (manual)

1. Buka project Supabase → **SQL Editor** → **New query**.
2. Tempel seluruh isi `supabase/migrations/20261222000000_init_smarttrack.sql`, klik **Run**.
3. Buat query baru, tempel seluruh isi `supabase/seed.sql`, klik **Run**.
4. Pastikan di **Table Editor** muncul 5 tabel dan data seed.

### Opsi C — Supabase CLI

```bash
supabase link --project-ref <project-ref>
supabase db push
# lalu jalankan supabase/seed.sql melalui SQL Editor atau:
# psql "$DATABASE_URL" -f supabase/seed.sql
```

> Jika `seed.sql` dijalankan ulang, data demo di-refresh (waktu relatif diperbarui). Trigger `set_updated_at` dapat membuat `updated_at` shipment menjadi waktu seed saat update; timeline `tracking_events` tetap memakai waktu relatif yang benar.

### Opsi D — Verifikasi SQL lokal tanpa Supabase (PGlite)

```bash
npm run test:sql
```

Menjalankan PostgreSQL WASM (PGlite) dengan stub skema `auth`/`pgcrypto`, lalu mengeksekusi migration dan seed asli, mengulangnya untuk uji idempotensi, dan menguji RLS sebagai anon, customer 1, customer 2, dan admin (26 pemeriksaan). Ini **bukan pengganti** Supabase/GoTrue: login nyata, hash password `pgcrypto`, dan perilaku PostgREST tetap harus diuji di project Supabase.

---

## 9. Query Verifikasi

Jalankan di SQL Editor setelah migration + seed:

```sql
-- 1. Jumlah baris
select 'profiles' as tabel, count(*) from public.profiles
union all select 'shipments', count(*) from public.shipments
union all select 'tracking_events', count(*) from public.tracking_events
union all select 'complaints', count(*) from public.complaints
union all select 'chat_messages', count(*) from public.chat_messages;

-- 2. Distribusi status shipment
select status, count(*) from public.shipments group by status order by count(*) desc;

-- 3. RLS harus aktif di semua tabel
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('profiles','shipments','tracking_events','complaints','chat_messages');

-- 4. Jumlah policy per tabel
select tablename, count(*) as policies
from pg_policies
where schemaname = 'public'
group by tablename
order by tablename;

-- 5. Pastikan tidak ada resi ganda
select tracking_number, count(*) from public.shipments group by 1 having count(*) > 1;
```

Uji RLS langsung di SQL Editor (mensimulasikan user customer 1):

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select count(*) as terlihat_customer1 from public.shipments; -- harus 15
select count(*) as milik_customer2 from public.shipments where customer_id = '22222222-2222-4222-8222-222222222222'; -- harus 0
rollback;
```

Uji akses admin:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}', true);
select count(*) as terlihat_admin from public.shipments; -- harus 24
rollback;
```

> Jika hasil berbeda, pastikan fungsi `auth.uid()` membaca klaim `sub` (di Supabase lokal/remote biasanya berfungsi; jika tidak, gunakan pengujian lewat aplikasi dengan akun demo).

---

## 10. Backup, Reset, dan Perubahan Skema

- **Backup:** Supabase Dashboard → Database → Backups, atau `pg_dump`.
- **Reset data demo:** jalankan ulang `supabase/seed.sql` (idempotent) atau hapus baris dengan ID deterministik lalu seed ulang.
- **Menambah kolom/tabel:** buat file migration baru bernomor timestamp setelah `20261222000000_init_smarttrack.sql`; jangan mengubah migration yang sudah dijalankan di lingkungan bersama. Perbarui `docs/DATABASE.md`, tipe di `types/index.ts`, dan schema zod.
- **Mengubah status/kategori:** perbarui constraint CHECK di migration baru, `lib/constants.ts`, `lib/status.ts`, seed, dan unit test.

---

## 11. Catatan Keamanan Database

- Service Role Key melewati RLS. Jangan pernah mengeksposnya ke browser; jangan menambahkan `NEXT_PUBLIC_` pada nama variabelnya.
- Jangan menambahkan policy `USING (true)` pada tabel pengiriman/keluhan/chat.
- Fungsi `is_admin()` memakai `SECURITY DEFINER` dengan `search_path = public` untuk mencegah pembajakan objek.
- Semua fungsi memiliki `SET search_path` eksplisit.
- Extensions `pgcrypto` dibuat di skema `extensions` (standar Supabase).
