-- ============================================================================
-- DHL SmartTrack AI — Initial Schema, Functions, Triggers, Indexes, dan RLS
-- Migration ini aman dijalankan ulang (idempotent).
-- Jalankan melalui Supabase SQL Editor atau `supabase db push`.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- 1. TABEL
-- ----------------------------------------------------------------------------

-- profiles: data publik pengguna yang terhubung 1:1 dengan auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  email text not null,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- shipments: data pengiriman
create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique
    check (tracking_number ~ '^DHL[0-9]{9,12}$'),
  customer_id uuid not null references public.profiles (id) on delete restrict,
  sender_name text not null check (char_length(btrim(sender_name)) between 2 and 100),
  receiver_name text not null check (char_length(btrim(receiver_name)) between 2 and 100),
  origin text not null check (char_length(btrim(origin)) between 2 and 100),
  destination text not null check (char_length(btrim(destination)) between 2 and 100),
  status text not null default 'Shipment Created'
    check (status in (
      'Shipment Created',
      'Picked Up',
      'In Transit',
      'Arrived at Facility',
      'Out for Delivery',
      'Delivered',
      'Delivery Exception'
    )),
  estimated_delivery date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- tracking_events: riwayat pergerakan paket
create table if not exists public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  location text not null check (char_length(btrim(location)) between 2 and 100),
  status text not null
    check (status in (
      'Shipment Created',
      'Picked Up',
      'In Transit',
      'Arrived at Facility',
      'Out for Delivery',
      'Delivered',
      'Delivery Exception'
    )),
  description text not null check (char_length(btrim(description)) between 5 and 500),
  event_time timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- complaints: laporan keluhan pelanggan
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete restrict,
  shipment_id uuid not null references public.shipments (id) on delete restrict,
  category text not null
    check (category in (
      'Delayed Delivery',
      'Package Not Received',
      'Damaged Package',
      'Incorrect Delivery',
      'Other Issues'
    )),
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  status text not null default 'Open'
    check (status in ('Open', 'In Progress', 'Resolved', 'Closed')),
  admin_response text check (admin_response is null or char_length(admin_response) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- chat_messages: riwayat percakapan SmartTrack AI Assistant
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  shipment_id uuid references public.shipments (id) on delete set null,
  sender text not null check (sender in ('user', 'assistant')),
  message text not null check (char_length(btrim(message)) between 1 and 8000),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEX
-- ----------------------------------------------------------------------------

create index if not exists shipments_tracking_number_idx on public.shipments (tracking_number);
create index if not exists shipments_customer_id_idx on public.shipments (customer_id);
create index if not exists shipments_customer_created_idx on public.shipments (customer_id, created_at desc);
create index if not exists shipments_status_idx on public.shipments (status);
create index if not exists shipments_created_at_idx on public.shipments (created_at desc);
create index if not exists shipments_estimated_delivery_idx on public.shipments (estimated_delivery);

create index if not exists tracking_events_shipment_id_idx on public.tracking_events (shipment_id);
create index if not exists tracking_events_shipment_time_idx on public.tracking_events (shipment_id, event_time desc);
create index if not exists tracking_events_status_idx on public.tracking_events (status);
create index if not exists tracking_events_created_at_idx on public.tracking_events (created_at desc);

create index if not exists complaints_customer_id_idx on public.complaints (customer_id);
create index if not exists complaints_shipment_id_idx on public.complaints (shipment_id);
create index if not exists complaints_status_idx on public.complaints (status);
create index if not exists complaints_category_idx on public.complaints (category);
create index if not exists complaints_created_at_idx on public.complaints (created_at desc);

create index if not exists chat_messages_customer_id_idx on public.chat_messages (customer_id);
create index if not exists chat_messages_shipment_id_idx on public.chat_messages (shipment_id);
create index if not exists chat_messages_customer_created_idx on public.chat_messages (customer_id, created_at desc);
create index if not exists chat_messages_created_at_idx on public.chat_messages (created_at desc);

-- ----------------------------------------------------------------------------
-- 3. FUNGSI & TRIGGER
-- ----------------------------------------------------------------------------

-- updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Helper role admin. SECURITY DEFINER untuk menghindari rekursi RLS pada profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Membuat profil otomatis saat user mendaftar melalui Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, 'pengguna'), '@', 1)
    ),
    coalesce(new.email, ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Melindungi kolom role dan email dari perubahan oleh non-admin.
create or replace function public.prevent_profile_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role or new.email is distinct from old.email then
    -- auth.role() bernilai null pada SQL Editor / koneksi database langsung,
    -- 'service_role' pada service key, dan 'authenticated'/'anon' pada API publik.
    if auth.role() is not null
       and auth.role() <> 'service_role'
       and not public.is_admin() then
      raise exception 'Hanya admin yang boleh mengubah role atau email profil.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Pasang trigger (drop dulu agar migration aman dijalankan ulang)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_change();

drop trigger if exists shipments_set_updated_at on public.shipments;
create trigger shipments_set_updated_at
  before update on public.shipments
  for each row execute function public.set_updated_at();

drop trigger if exists complaints_set_updated_at on public.complaints;
create trigger complaints_set_updated_at
  before update on public.complaints
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.shipments enable row level security;
alter table public.tracking_events enable row level security;
alter table public.complaints enable row level security;
alter table public.chat_messages enable row level security;

-- profiles -------------------------------------------------------------------
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'customer');

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- shipments ------------------------------------------------------------------
drop policy if exists "shipments_select_own_or_admin" on public.shipments;
create policy "shipments_select_own_or_admin"
  on public.shipments for select
  to authenticated
  using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "shipments_insert_admin" on public.shipments;
create policy "shipments_insert_admin"
  on public.shipments for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "shipments_update_admin" on public.shipments;
create policy "shipments_update_admin"
  on public.shipments for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "shipments_delete_admin" on public.shipments;
create policy "shipments_delete_admin"
  on public.shipments for delete
  to authenticated
  using (public.is_admin());

-- tracking_events ------------------------------------------------------------
drop policy if exists "tracking_events_select_related" on public.tracking_events;
create policy "tracking_events_select_related"
  on public.tracking_events for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.shipments s
      where s.id = tracking_events.shipment_id
        and s.customer_id = auth.uid()
    )
  );

drop policy if exists "tracking_events_insert_admin" on public.tracking_events;
create policy "tracking_events_insert_admin"
  on public.tracking_events for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "tracking_events_update_admin" on public.tracking_events;
create policy "tracking_events_update_admin"
  on public.tracking_events for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "tracking_events_delete_admin" on public.tracking_events;
create policy "tracking_events_delete_admin"
  on public.tracking_events for delete
  to authenticated
  using (public.is_admin());

-- complaints -----------------------------------------------------------------
drop policy if exists "complaints_select_own_or_admin" on public.complaints;
create policy "complaints_select_own_or_admin"
  on public.complaints for select
  to authenticated
  using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "complaints_insert_own_or_admin" on public.complaints;
create policy "complaints_insert_own_or_admin"
  on public.complaints for insert
  to authenticated
  with check (
    public.is_admin()
    or (
      customer_id = auth.uid()
      and exists (
        select 1 from public.shipments s
        where s.id = complaints.shipment_id
          and s.customer_id = auth.uid()
      )
    )
  );

drop policy if exists "complaints_update_admin" on public.complaints;
create policy "complaints_update_admin"
  on public.complaints for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "complaints_delete_admin" on public.complaints;
create policy "complaints_delete_admin"
  on public.complaints for delete
  to authenticated
  using (public.is_admin());

-- chat_messages --------------------------------------------------------------
drop policy if exists "chat_messages_select_own_or_admin" on public.chat_messages;
create policy "chat_messages_select_own_or_admin"
  on public.chat_messages for select
  to authenticated
  using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "chat_messages_insert_user" on public.chat_messages;
create policy "chat_messages_insert_user"
  on public.chat_messages for insert
  to authenticated
  with check (
    customer_id = auth.uid()
    and sender = 'user'
    and (
      shipment_id is null
      or exists (
        select 1 from public.shipments s
        where s.id = chat_messages.shipment_id
          and s.customer_id = auth.uid()
      )
    )
  );

drop policy if exists "chat_messages_delete_own_or_admin" on public.chat_messages;
create policy "chat_messages_delete_own_or_admin"
  on public.chat_messages for delete
  to authenticated
  using (customer_id = auth.uid() or public.is_admin());

-- Catatan: jawaban assistant disimpan oleh server menggunakan Service Role
-- setelah autentikasi & otorisasi diverifikasi, sehingga tidak ada policy
-- insert untuk sender = 'assistant' dari client.

-- ----------------------------------------------------------------------------
-- 5. RELOAD SCHEMA CACHE POSTGREST
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
