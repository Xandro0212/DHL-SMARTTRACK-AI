-- ============================================================================
-- DHL SmartTrack AI — Seed Data Demo (idempotent)
-- Jalankan SETELAH migration 20261222000000_init_smarttrack.sql.
-- Berisi 3 akun demo, 24 shipment, tracking events, dan 9 keluhan.
-- Semua nama, email, dan nomor resi adalah data dummy untuk prototype akademik.
--
-- Akun demo (password sama untuk ketiganya): DemoDHL2026!
--   admin@demo.dhl.test       -> role admin
--   customer@demo.dhl.test    -> role customer (Raka Pratama)
--   customer2@demo.dhl.test   -> role customer (Sinta Maharani)
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- 1. AKUN DEMO DI auth.users + auth.identities
-- ----------------------------------------------------------------------------
do $$
declare
  v_password text := 'DemoDHL2026!';
  v_user record;
begin
  for v_user in
    select * from (values
      ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'admin@demo.dhl.test', 'Admin Customer Service'),
      ('11111111-1111-4111-8111-111111111111'::uuid, 'customer@demo.dhl.test', 'Raka Pratama'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'customer2@demo.dhl.test', 'Sinta Maharani')
    ) as t(id, email, full_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user.id, 'authenticated', 'authenticated',
      v_user.email, extensions.crypt(v_password, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', v_user.full_name, 'email', v_user.email),
      now(), now(), '', '', '', ''
    )
    on conflict (id) do update set
      email = excluded.email,
      encrypted_password = excluded.encrypted_password,
      email_confirmed_at = now(),
      email_change = '',
      confirmation_token = '',
      recovery_token = '',
      email_change_token_new = '',
      raw_user_meta_data = excluded.raw_user_meta_data,
      updated_at = now();

    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      v_user.id::text, v_user.id,
      jsonb_build_object('sub', v_user.id::text, 'email', v_user.email, 'email_verified', true),
      'email', now(), now(), now()
    )
    on conflict (provider_id, provider) do nothing;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 2. PROFILES
-- ----------------------------------------------------------------------------
insert into public.profiles (id, full_name, email, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Admin Customer Service', 'admin@demo.dhl.test', 'admin'),
  ('11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'customer@demo.dhl.test', 'customer'),
  ('22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'customer2@demo.dhl.test', 'customer')
on conflict (id) do update set
  full_name = excluded.full_name,
  email = excluded.email,
  role = excluded.role;

-- ----------------------------------------------------------------------------
-- 3. SHIPMENTS (24 data dummy dengan variasi status)
-- ----------------------------------------------------------------------------
insert into public.shipments (
  id, tracking_number, customer_id, sender_name, receiver_name, origin, destination,
  status, estimated_delivery, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001', 'DHL123456789', '11111111-1111-4111-8111-111111111111', 'Nadia Kusuma', 'Raka Pratama', 'Jakarta', 'Surabaya', 'Delivered', current_date - 5, now() - interval '8 days', now() - interval '134.0 hours'),
  ('10000000-0000-4000-8000-000000000002', 'DHL123456790', '11111111-1111-4111-8111-111111111111', 'Bima Saputra', 'Dewi Lestari', 'Bandung', 'Yogyakarta', 'In Transit', current_date + 3, now() - interval '2 days', now() - interval '8.0 hours'),
  ('10000000-0000-4000-8000-000000000003', 'DHL123456791', '11111111-1111-4111-8111-111111111111', 'Toko Sinar Abadi', 'Raka Pratama', 'Surabaya', 'Jakarta', 'Out for Delivery', current_date, now() - interval '3 days', now() - interval '22.0 hours'),
  ('10000000-0000-4000-8000-000000000004', 'DHL123456792', '11111111-1111-4111-8111-111111111111', 'Andi Wijaya', 'Raka Pratama', 'Medan', 'Jakarta', 'Delivery Exception', current_date - 1, now() - interval '4 days', now() - interval '48.0 hours'),
  ('10000000-0000-4000-8000-000000000005', 'DHL123456793', '11111111-1111-4111-8111-111111111111', 'CV Maju Bersama', 'Raka Pratama', 'Jakarta', 'Bandung', 'Delivered', current_date - 9, now() - interval '12 days', now() - interval '230.0 hours'),
  ('10000000-0000-4000-8000-000000000006', 'DHL123456794', '22222222-2222-4222-8222-222222222222', 'Putri Anjani', 'Sinta Maharani', 'Semarang', 'Surabaya', 'Delivered', current_date - 52, now() - interval '55 days', now() - interval '1262.0 hours'),
  ('10000000-0000-4000-8000-000000000007', 'DHL123456795', '22222222-2222-4222-8222-222222222222', 'Toko Karya Mandiri', 'Sinta Maharani', 'Jakarta', 'Denpasar', 'Arrived at Facility', current_date + 1, now() - interval '3 days', now() - interval '32.0 hours'),
  ('10000000-0000-4000-8000-000000000008', 'DHL123456796', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Fajar Nugroho', 'Jakarta', 'Makassar', 'Shipment Created', current_date + 5, now() - interval '0.2 days', now() - interval '4.8 hours'),
  ('10000000-0000-4000-8000-000000000009', 'DHL123456797', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Larasati Putri', 'Bogor', 'Bandung', 'Picked Up', current_date + 4, now() - interval '1 days', now() - interval '20.0 hours'),
  ('10000000-0000-4000-8000-000000000010', 'DHL123456798', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Hendra Gunawan', 'Surabaya', 'Jakarta', 'Delivered', current_date - 32, now() - interval '35 days', now() - interval '782.0 hours'),
  ('10000000-0000-4000-8000-000000000011', 'DHL123456799', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Maya Puspita', 'Jakarta', 'Semarang', 'Delivered', current_date - 145, now() - interval '148 days', now() - interval '3494.0 hours'),
  ('10000000-0000-4000-8000-000000000012', 'DHL123456800', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Dimas Prasetyo', 'Denpasar', 'Jakarta', 'Delivered', current_date - 135, now() - interval '138 days', now() - interval '3254.0 hours'),
  ('10000000-0000-4000-8000-000000000013', 'DHL123456801', '11111111-1111-4111-8111-111111111111', 'Nadia Kusuma', 'Raka Pratama', 'Palembang', 'Jakarta', 'In Transit', current_date + 2, now() - interval '1.5 days', now() - interval '0.5 hours'),
  ('10000000-0000-4000-8000-000000000014', 'DHL123456802', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Yusuf Ramadhan', 'Makassar', 'Balikpapan', 'Delivery Exception', current_date - 2, now() - interval '5 days', now() - interval '72.0 hours'),
  ('10000000-0000-4000-8000-000000000015', 'DHL123456803', '11111111-1111-4111-8111-111111111111', 'Toko Sinar Abadi', 'Raka Pratama', 'Malang', 'Jakarta', 'Arrived at Facility', current_date, now() - interval '3.2 days', now() - interval '36.8 hours'),
  ('10000000-0000-4000-8000-000000000016', 'DHL123456804', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Intan Permata', 'Jakarta', 'Medan', 'Delivered', current_date - 92, now() - interval '95 days', now() - interval '2222.0 hours'),
  ('10000000-0000-4000-8000-000000000017', 'DHL123456805', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Bayu Aditya', 'Bandung', 'Semarang', 'Delivered', current_date - 35, now() - interval '38 days', now() - interval '854.0 hours'),
  ('10000000-0000-4000-8000-000000000018', 'DHL123456806', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Sari Wulandari', 'Yogyakarta', 'Jakarta', 'Out for Delivery', current_date, now() - interval '2.8 days', now() - interval '17.2 hours'),
  ('10000000-0000-4000-8000-000000000019', 'DHL123456807', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Rizky Firmansyah', 'Jakarta', 'Palembang', 'Shipment Created', current_date + 6, now() - interval '0.5 days', now() - interval '12.0 hours'),
  ('10000000-0000-4000-8000-000000000020', 'DHL123456808', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Agus Setiawan', 'Surabaya', 'Makassar', 'Delivered', current_date - 99, now() - interval '102 days', now() - interval '2390.0 hours'),
  ('10000000-0000-4000-8000-000000000021', 'DHL123456809', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Fitri Handayani', 'Jakarta', 'Malang', 'Delivered', current_date - 109, now() - interval '112 days', now() - interval '2630.0 hours'),
  ('10000000-0000-4000-8000-000000000022', 'DHL123456810', '11111111-1111-4111-8111-111111111111', 'Toko Karya Mandiri', 'Raka Pratama', 'Medan', 'Palembang', 'In Transit', current_date + 4, now() - interval '2 days', now() - interval '8.0 hours'),
  ('10000000-0000-4000-8000-000000000023', 'DHL123456811', '11111111-1111-4111-8111-111111111111', 'Raka Pratama', 'Dian Safitri', 'Jakarta', 'Bogor', 'Picked Up', current_date + 2, now() - interval '0.8 days', now() - interval '15.2 hours'),
  ('10000000-0000-4000-8000-000000000024', 'DHL123456812', '22222222-2222-4222-8222-222222222222', 'Sinta Maharani', 'Eko Purnomo', 'Bandung', 'Surabaya', 'Delivered', current_date - 125, now() - interval '128 days', now() - interval '3014.0 hours')
on conflict (tracking_number) do update set
  customer_id = excluded.customer_id,
  sender_name = excluded.sender_name,
  receiver_name = excluded.receiver_name,
  origin = excluded.origin,
  destination = excluded.destination,
  status = excluded.status,
  estimated_delivery = excluded.estimated_delivery,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at;

-- ----------------------------------------------------------------------------
-- 4. TRACKING EVENTS
-- ----------------------------------------------------------------------------
insert into public.tracking_events (id, shipment_id, location, status, description, event_time, created_at)
select
  v.id::uuid,
  s.id,
  v.location,
  v.status,
  v.description,
  now() - (v.hours_ago || ' hours')::interval,
  now() - (v.hours_ago || ' hours')::interval
from (values
  ('20000000-0000-4000-8000-000000000011', 'DHL123456789', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '192'),
  ('20000000-0000-4000-8000-000000000012', 'DHL123456789', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '188'),
  ('20000000-0000-4000-8000-000000000013', 'DHL123456789', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '178'),
  ('20000000-0000-4000-8000-000000000014', 'DHL123456789', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Surabaya.', '164'),
  ('20000000-0000-4000-8000-000000000015', 'DHL123456789', 'Surabaya Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Surabaya.', '152'),
  ('20000000-0000-4000-8000-000000000016', 'DHL123456789', 'Surabaya Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Surabaya.', '142'),
  ('20000000-0000-4000-8000-000000000017', 'DHL123456789', 'Surabaya', 'Delivered', 'Paket telah diterima oleh penerima di Surabaya.', '134'),
  ('20000000-0000-4000-8000-000000000021', 'DHL123456790', 'Bandung', 'Shipment Created', 'Data pengiriman dibuat di Bandung. Paket menunggu penjemputan kurir.', '48'),
  ('20000000-0000-4000-8000-000000000022', 'DHL123456790', 'Bandung', 'Picked Up', 'Paket telah dijemput kurir DHL di Bandung.', '44'),
  ('20000000-0000-4000-8000-000000000023', 'DHL123456790', 'Bandung Gateway', 'In Transit', 'Paket berangkat dari fasilitas Bandung menuju hub transit.', '34'),
  ('20000000-0000-4000-8000-000000000024', 'DHL123456790', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Yogyakarta.', '20'),
  ('20000000-0000-4000-8000-000000000031', 'DHL123456791', 'Surabaya', 'Shipment Created', 'Data pengiriman dibuat di Surabaya. Paket menunggu penjemputan kurir.', '72'),
  ('20000000-0000-4000-8000-000000000032', 'DHL123456791', 'Surabaya', 'Picked Up', 'Paket telah dijemput kurir DHL di Surabaya.', '68'),
  ('20000000-0000-4000-8000-000000000033', 'DHL123456791', 'Surabaya Gateway', 'In Transit', 'Paket berangkat dari fasilitas Surabaya menuju hub transit.', '58'),
  ('20000000-0000-4000-8000-000000000034', 'DHL123456791', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '44'),
  ('20000000-0000-4000-8000-000000000035', 'DHL123456791', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '32'),
  ('20000000-0000-4000-8000-000000000036', 'DHL123456791', 'Jakarta Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Jakarta.', '22'),
  ('20000000-0000-4000-8000-000000000041', 'DHL123456792', 'Medan', 'Shipment Created', 'Data pengiriman dibuat di Medan. Paket menunggu penjemputan kurir.', '96'),
  ('20000000-0000-4000-8000-000000000042', 'DHL123456792', 'Medan', 'Picked Up', 'Paket telah dijemput kurir DHL di Medan.', '92'),
  ('20000000-0000-4000-8000-000000000043', 'DHL123456792', 'Medan Gateway', 'In Transit', 'Paket berangkat dari fasilitas Medan menuju hub transit.', '82'),
  ('20000000-0000-4000-8000-000000000044', 'DHL123456792', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '68'),
  ('20000000-0000-4000-8000-000000000045', 'DHL123456792', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '56'),
  ('20000000-0000-4000-8000-000000000046', 'DHL123456792', 'Jakarta Delivery Facility', 'Delivery Exception', 'Kurir tidak berhasil menemukan alamat penerima di Jakarta. Customer Service akan menghubungi penerima untuk konfirmasi alamat.', '48'),
  ('20000000-0000-4000-8000-000000000051', 'DHL123456793', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '288'),
  ('20000000-0000-4000-8000-000000000052', 'DHL123456793', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '284'),
  ('20000000-0000-4000-8000-000000000053', 'DHL123456793', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '274'),
  ('20000000-0000-4000-8000-000000000054', 'DHL123456793', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Bandung.', '260'),
  ('20000000-0000-4000-8000-000000000055', 'DHL123456793', 'Bandung Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Bandung.', '248'),
  ('20000000-0000-4000-8000-000000000056', 'DHL123456793', 'Bandung Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Bandung.', '238'),
  ('20000000-0000-4000-8000-000000000057', 'DHL123456793', 'Bandung', 'Delivered', 'Paket telah diterima oleh penerima di Bandung.', '230'),
  ('20000000-0000-4000-8000-000000000061', 'DHL123456794', 'Semarang', 'Shipment Created', 'Data pengiriman dibuat di Semarang. Paket menunggu penjemputan kurir.', '1320'),
  ('20000000-0000-4000-8000-000000000062', 'DHL123456794', 'Semarang', 'Picked Up', 'Paket telah dijemput kurir DHL di Semarang.', '1316'),
  ('20000000-0000-4000-8000-000000000063', 'DHL123456794', 'Semarang Gateway', 'In Transit', 'Paket berangkat dari fasilitas Semarang menuju hub transit.', '1306'),
  ('20000000-0000-4000-8000-000000000064', 'DHL123456794', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Surabaya.', '1292'),
  ('20000000-0000-4000-8000-000000000065', 'DHL123456794', 'Surabaya Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Surabaya.', '1280'),
  ('20000000-0000-4000-8000-000000000066', 'DHL123456794', 'Surabaya Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Surabaya.', '1270'),
  ('20000000-0000-4000-8000-000000000067', 'DHL123456794', 'Surabaya', 'Delivered', 'Paket telah diterima oleh penerima di Surabaya.', '1262'),
  ('20000000-0000-4000-8000-000000000071', 'DHL123456795', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '72'),
  ('20000000-0000-4000-8000-000000000072', 'DHL123456795', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '68'),
  ('20000000-0000-4000-8000-000000000073', 'DHL123456795', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '58'),
  ('20000000-0000-4000-8000-000000000074', 'DHL123456795', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Denpasar.', '44'),
  ('20000000-0000-4000-8000-000000000075', 'DHL123456795', 'Denpasar Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Denpasar.', '32'),
  ('20000000-0000-4000-8000-000000000081', 'DHL123456796', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '4.8'),
  ('20000000-0000-4000-8000-000000000091', 'DHL123456797', 'Bogor', 'Shipment Created', 'Data pengiriman dibuat di Bogor. Paket menunggu penjemputan kurir.', '24'),
  ('20000000-0000-4000-8000-000000000092', 'DHL123456797', 'Bogor', 'Picked Up', 'Paket telah dijemput kurir DHL di Bogor.', '20'),
  ('20000000-0000-4000-8000-000000000101', 'DHL123456798', 'Surabaya', 'Shipment Created', 'Data pengiriman dibuat di Surabaya. Paket menunggu penjemputan kurir.', '840'),
  ('20000000-0000-4000-8000-000000000102', 'DHL123456798', 'Surabaya', 'Picked Up', 'Paket telah dijemput kurir DHL di Surabaya.', '836'),
  ('20000000-0000-4000-8000-000000000103', 'DHL123456798', 'Surabaya Gateway', 'In Transit', 'Paket berangkat dari fasilitas Surabaya menuju hub transit.', '826'),
  ('20000000-0000-4000-8000-000000000104', 'DHL123456798', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '812'),
  ('20000000-0000-4000-8000-000000000105', 'DHL123456798', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '800'),
  ('20000000-0000-4000-8000-000000000106', 'DHL123456798', 'Jakarta Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Jakarta.', '790'),
  ('20000000-0000-4000-8000-000000000107', 'DHL123456798', 'Jakarta', 'Delivered', 'Paket telah diterima oleh penerima di Jakarta.', '782'),
  ('20000000-0000-4000-8000-000000000111', 'DHL123456799', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '3552'),
  ('20000000-0000-4000-8000-000000000112', 'DHL123456799', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '3548'),
  ('20000000-0000-4000-8000-000000000113', 'DHL123456799', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '3538'),
  ('20000000-0000-4000-8000-000000000114', 'DHL123456799', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Semarang.', '3524'),
  ('20000000-0000-4000-8000-000000000115', 'DHL123456799', 'Semarang Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Semarang.', '3512'),
  ('20000000-0000-4000-8000-000000000116', 'DHL123456799', 'Semarang Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Semarang.', '3502'),
  ('20000000-0000-4000-8000-000000000117', 'DHL123456799', 'Semarang', 'Delivered', 'Paket telah diterima oleh penerima di Semarang.', '3494'),
  ('20000000-0000-4000-8000-000000000121', 'DHL123456800', 'Denpasar', 'Shipment Created', 'Data pengiriman dibuat di Denpasar. Paket menunggu penjemputan kurir.', '3312'),
  ('20000000-0000-4000-8000-000000000122', 'DHL123456800', 'Denpasar', 'Picked Up', 'Paket telah dijemput kurir DHL di Denpasar.', '3308'),
  ('20000000-0000-4000-8000-000000000123', 'DHL123456800', 'Denpasar Gateway', 'In Transit', 'Paket berangkat dari fasilitas Denpasar menuju hub transit.', '3298'),
  ('20000000-0000-4000-8000-000000000124', 'DHL123456800', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '3284'),
  ('20000000-0000-4000-8000-000000000125', 'DHL123456800', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '3272'),
  ('20000000-0000-4000-8000-000000000126', 'DHL123456800', 'Jakarta Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Jakarta.', '3262'),
  ('20000000-0000-4000-8000-000000000127', 'DHL123456800', 'Jakarta', 'Delivered', 'Paket telah diterima oleh penerima di Jakarta.', '3254'),
  ('20000000-0000-4000-8000-000000000131', 'DHL123456801', 'Palembang', 'Shipment Created', 'Data pengiriman dibuat di Palembang. Paket menunggu penjemputan kurir.', '36'),
  ('20000000-0000-4000-8000-000000000132', 'DHL123456801', 'Palembang', 'Picked Up', 'Paket telah dijemput kurir DHL di Palembang.', '32'),
  ('20000000-0000-4000-8000-000000000133', 'DHL123456801', 'Palembang Gateway', 'In Transit', 'Paket berangkat dari fasilitas Palembang menuju hub transit.', '22'),
  ('20000000-0000-4000-8000-000000000134', 'DHL123456801', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '8'),
  ('20000000-0000-4000-8000-000000000141', 'DHL123456802', 'Makassar', 'Shipment Created', 'Data pengiriman dibuat di Makassar. Paket menunggu penjemputan kurir.', '120'),
  ('20000000-0000-4000-8000-000000000142', 'DHL123456802', 'Makassar', 'Picked Up', 'Paket telah dijemput kurir DHL di Makassar.', '116'),
  ('20000000-0000-4000-8000-000000000143', 'DHL123456802', 'Makassar Gateway', 'In Transit', 'Paket berangkat dari fasilitas Makassar menuju hub transit.', '106'),
  ('20000000-0000-4000-8000-000000000144', 'DHL123456802', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Balikpapan.', '92'),
  ('20000000-0000-4000-8000-000000000145', 'DHL123456802', 'Balikpapan Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Balikpapan.', '80'),
  ('20000000-0000-4000-8000-000000000146', 'DHL123456802', 'Balikpapan Delivery Facility', 'Delivery Exception', 'Paket tertahan sementara di fasilitas karena kendala kelengkapan dokumen pengiriman.', '72'),
  ('20000000-0000-4000-8000-000000000151', 'DHL123456803', 'Malang', 'Shipment Created', 'Data pengiriman dibuat di Malang. Paket menunggu penjemputan kurir.', '76.8'),
  ('20000000-0000-4000-8000-000000000152', 'DHL123456803', 'Malang', 'Picked Up', 'Paket telah dijemput kurir DHL di Malang.', '72.8'),
  ('20000000-0000-4000-8000-000000000153', 'DHL123456803', 'Malang Gateway', 'In Transit', 'Paket berangkat dari fasilitas Malang menuju hub transit.', '62.8'),
  ('20000000-0000-4000-8000-000000000154', 'DHL123456803', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '48.8'),
  ('20000000-0000-4000-8000-000000000155', 'DHL123456803', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '36.8'),
  ('20000000-0000-4000-8000-000000000161', 'DHL123456804', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '2280'),
  ('20000000-0000-4000-8000-000000000162', 'DHL123456804', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '2276'),
  ('20000000-0000-4000-8000-000000000163', 'DHL123456804', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '2266'),
  ('20000000-0000-4000-8000-000000000164', 'DHL123456804', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Medan.', '2252'),
  ('20000000-0000-4000-8000-000000000165', 'DHL123456804', 'Medan Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Medan.', '2240'),
  ('20000000-0000-4000-8000-000000000166', 'DHL123456804', 'Medan Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Medan.', '2230'),
  ('20000000-0000-4000-8000-000000000167', 'DHL123456804', 'Medan', 'Delivered', 'Paket telah diterima oleh penerima di Medan.', '2222'),
  ('20000000-0000-4000-8000-000000000171', 'DHL123456805', 'Bandung', 'Shipment Created', 'Data pengiriman dibuat di Bandung. Paket menunggu penjemputan kurir.', '912'),
  ('20000000-0000-4000-8000-000000000172', 'DHL123456805', 'Bandung', 'Picked Up', 'Paket telah dijemput kurir DHL di Bandung.', '908'),
  ('20000000-0000-4000-8000-000000000173', 'DHL123456805', 'Bandung Gateway', 'In Transit', 'Paket berangkat dari fasilitas Bandung menuju hub transit.', '898'),
  ('20000000-0000-4000-8000-000000000174', 'DHL123456805', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Semarang.', '884'),
  ('20000000-0000-4000-8000-000000000175', 'DHL123456805', 'Semarang Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Semarang.', '872'),
  ('20000000-0000-4000-8000-000000000176', 'DHL123456805', 'Semarang Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Semarang.', '862'),
  ('20000000-0000-4000-8000-000000000177', 'DHL123456805', 'Semarang', 'Delivered', 'Paket telah diterima oleh penerima di Semarang.', '854'),
  ('20000000-0000-4000-8000-000000000181', 'DHL123456806', 'Yogyakarta', 'Shipment Created', 'Data pengiriman dibuat di Yogyakarta. Paket menunggu penjemputan kurir.', '67.2'),
  ('20000000-0000-4000-8000-000000000182', 'DHL123456806', 'Yogyakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Yogyakarta.', '63.2'),
  ('20000000-0000-4000-8000-000000000183', 'DHL123456806', 'Yogyakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Yogyakarta menuju hub transit.', '53.2'),
  ('20000000-0000-4000-8000-000000000184', 'DHL123456806', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Jakarta.', '39.2'),
  ('20000000-0000-4000-8000-000000000185', 'DHL123456806', 'Jakarta Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Jakarta.', '27.2'),
  ('20000000-0000-4000-8000-000000000186', 'DHL123456806', 'Jakarta Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Jakarta.', '17.2'),
  ('20000000-0000-4000-8000-000000000191', 'DHL123456807', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '12'),
  ('20000000-0000-4000-8000-000000000201', 'DHL123456808', 'Surabaya', 'Shipment Created', 'Data pengiriman dibuat di Surabaya. Paket menunggu penjemputan kurir.', '2448'),
  ('20000000-0000-4000-8000-000000000202', 'DHL123456808', 'Surabaya', 'Picked Up', 'Paket telah dijemput kurir DHL di Surabaya.', '2444'),
  ('20000000-0000-4000-8000-000000000203', 'DHL123456808', 'Surabaya Gateway', 'In Transit', 'Paket berangkat dari fasilitas Surabaya menuju hub transit.', '2434'),
  ('20000000-0000-4000-8000-000000000204', 'DHL123456808', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Makassar.', '2420'),
  ('20000000-0000-4000-8000-000000000205', 'DHL123456808', 'Makassar Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Makassar.', '2408'),
  ('20000000-0000-4000-8000-000000000206', 'DHL123456808', 'Makassar Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Makassar.', '2398'),
  ('20000000-0000-4000-8000-000000000207', 'DHL123456808', 'Makassar', 'Delivered', 'Paket telah diterima oleh penerima di Makassar.', '2390'),
  ('20000000-0000-4000-8000-000000000211', 'DHL123456809', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '2688'),
  ('20000000-0000-4000-8000-000000000212', 'DHL123456809', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '2684'),
  ('20000000-0000-4000-8000-000000000213', 'DHL123456809', 'Jakarta Gateway', 'In Transit', 'Paket berangkat dari fasilitas Jakarta menuju hub transit.', '2674'),
  ('20000000-0000-4000-8000-000000000214', 'DHL123456809', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Malang.', '2660'),
  ('20000000-0000-4000-8000-000000000215', 'DHL123456809', 'Malang Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Malang.', '2648'),
  ('20000000-0000-4000-8000-000000000216', 'DHL123456809', 'Malang Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Malang.', '2638'),
  ('20000000-0000-4000-8000-000000000217', 'DHL123456809', 'Malang', 'Delivered', 'Paket telah diterima oleh penerima di Malang.', '2630'),
  ('20000000-0000-4000-8000-000000000221', 'DHL123456810', 'Medan', 'Shipment Created', 'Data pengiriman dibuat di Medan. Paket menunggu penjemputan kurir.', '48'),
  ('20000000-0000-4000-8000-000000000222', 'DHL123456810', 'Medan', 'Picked Up', 'Paket telah dijemput kurir DHL di Medan.', '44'),
  ('20000000-0000-4000-8000-000000000223', 'DHL123456810', 'Medan Gateway', 'In Transit', 'Paket berangkat dari fasilitas Medan menuju hub transit.', '34'),
  ('20000000-0000-4000-8000-000000000224', 'DHL123456810', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Palembang.', '20'),
  ('20000000-0000-4000-8000-000000000231', 'DHL123456811', 'Jakarta', 'Shipment Created', 'Data pengiriman dibuat di Jakarta. Paket menunggu penjemputan kurir.', '19.2'),
  ('20000000-0000-4000-8000-000000000232', 'DHL123456811', 'Jakarta', 'Picked Up', 'Paket telah dijemput kurir DHL di Jakarta.', '15.2'),
  ('20000000-0000-4000-8000-000000000241', 'DHL123456812', 'Bandung', 'Shipment Created', 'Data pengiriman dibuat di Bandung. Paket menunggu penjemputan kurir.', '3072'),
  ('20000000-0000-4000-8000-000000000242', 'DHL123456812', 'Bandung', 'Picked Up', 'Paket telah dijemput kurir DHL di Bandung.', '3068'),
  ('20000000-0000-4000-8000-000000000243', 'DHL123456812', 'Bandung Gateway', 'In Transit', 'Paket berangkat dari fasilitas Bandung menuju hub transit.', '3058'),
  ('20000000-0000-4000-8000-000000000244', 'DHL123456812', 'Jakarta Transit Hub', 'In Transit', 'Paket diproses di Jakarta Transit Hub untuk diteruskan ke Surabaya.', '3044'),
  ('20000000-0000-4000-8000-000000000245', 'DHL123456812', 'Surabaya Delivery Facility', 'Arrived at Facility', 'Paket tiba di fasilitas pengiriman Surabaya.', '3032'),
  ('20000000-0000-4000-8000-000000000246', 'DHL123456812', 'Surabaya Delivery Facility', 'Out for Delivery', 'Paket sedang dibawa kurir untuk diantar ke alamat penerima di Surabaya.', '3022'),
  ('20000000-0000-4000-8000-000000000247', 'DHL123456812', 'Surabaya', 'Delivered', 'Paket telah diterima oleh penerima di Surabaya.', '3014')
) as v(id, tracking_number, location, status, description, hours_ago)
join public.shipments s on s.tracking_number = v.tracking_number
on conflict (id) do update set
  shipment_id = excluded.shipment_id,
  location = excluded.location,
  status = excluded.status,
  description = excluded.description,
  event_time = excluded.event_time,
  created_at = excluded.created_at;

-- ----------------------------------------------------------------------------
-- 5. COMPLAINTS (9 data dummy, berbagai kategori & status)
-- ----------------------------------------------------------------------------
insert into public.complaints (id, customer_id, shipment_id, category, description, status, admin_response, created_at, updated_at)
select
  c.id::uuid,
  c.customer_id::uuid,
  s.id,
  c.category,
  c.description,
  c.status,
  nullif(c.admin_response, ''),
  now() - (c.created_hours || ' hours')::interval,
  now() - (c.updated_hours || ' hours')::interval
from (values
  ('30000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'DHL123456792', 'Delayed Delivery', 'Paket saya tertahan di fasilitas Jakarta dan belum ada informasi lanjutan. Mohon dibantu pengecekan estimasi pengiriman.', 'Open', '', '36', '36'),
  ('30000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'DHL123456791', 'Delayed Delivery', 'Status paket sudah Out for Delivery sejak kemarin, tetapi paket belum juga sampai di alamat saya.', 'In Progress', 'Terima kasih atas laporannya. Kami sudah meneruskan pengecekan ke kurir area Jakarta dan akan mengabari perkembangan berikutnya.', '20', '6'),
  ('30000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'DHL123456789', 'Damaged Package', 'Kardus paket penyok dan salah satu barang di dalamnya retak saat diterima. Saya melampirkan kronologi kerusakan pada deskripsi ini.', 'Resolved', 'Kami sudah memverifikasi laporan kerusakan Anda. Proses klaim telah disetujui dan penyelesaian akan diinformasikan melalui email terdaftar.', '120', '48'),
  ('30000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'DHL123456793', 'Other Issues', 'Nama penerima pada bukti pengiriman tertulis berbeda dari nama yang seharusnya. Mohon dilakukan koreksi data.', 'Closed', 'Terima kasih atas masukannya. Data penerima telah kami perbarui dan bukti pengiriman yang benar sudah dikirimkan melalui email.', '240', '192'),
  ('30000000-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'DHL123456802', 'Delayed Delivery', 'Paket tujuan Balikpapan tertahan karena kendala dokumen. Saya membutuhkan kepastian kapan paket bisa kembali dikirim.', 'In Progress', 'Kami sedang berkoordinasi dengan fasilitas tujuan untuk melengkapi dokumen. Update akan diberikan maksimal 1x24 jam.', '60', '12'),
  ('30000000-0000-4000-8000-000000000006', '22222222-2222-4222-8222-222222222222', 'DHL123456795', 'Package Not Received', 'Paket sudah tiba di fasilitas Denpasar, namun sampai saat ini belum ada kurir yang menghubungi atau mengantar ke alamat.', 'Open', '', '14', '14'),
  ('30000000-0000-4000-8000-000000000007', '22222222-2222-4222-8222-222222222222', 'DHL123456800', 'Incorrect Delivery', 'Paket berstatus terkirim, tetapi diterima oleh orang yang tidak saya kenal di alamat tetangga. Mohon dibantu penelusuran.', 'Resolved', 'Setelah penelusuran dengan kurir, paket telah diambil kembali dan diserahkan kepada penerima yang benar. Mohon konfirmasi melalui email.', '500', '430'),
  ('30000000-0000-4000-8000-000000000008', '22222222-2222-4222-8222-222222222222', 'DHL123456794', 'Damaged Package', 'Segel paket sudah terbuka saat diterima dan salah satu produk mengalami kerusakan. Saya meminta proses penggantian.', 'Closed', 'Klaim penggantian telah selesai diproses. Tim kami sudah mengirimkan konfirmasi penyelesaian ke email terdaftar.', '760', '690'),
  ('30000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'DHL123456804', 'Package Not Received', 'Paket berstatus Delivered, tetapi saya tidak pernah menerima paket tersebut di alamat pengiriman. Mohon dibantu pengecekan bukti pengiriman.', 'Closed', 'Berdasarkan pengecekan bukti pengiriman, paket diterima oleh anggota keluarga di alamat tujuan. Keluhan ditutup setelah konfirmasi dari penerima.', '2300', '2200')
) as c(id, customer_id, tracking_number, category, description, status, admin_response, created_hours, updated_hours)
join public.shipments s on s.tracking_number = c.tracking_number
on conflict (id) do update set
  customer_id = excluded.customer_id,
  shipment_id = excluded.shipment_id,
  category = excluded.category,
  description = excluded.description,
  status = excluded.status,
  admin_response = excluded.admin_response,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at;

-- Chat messages sengaja tidak di-seed: riwayat percakapan dibuat nyata saat
-- pengguna menggunakan SmartTrack AI Assistant.

notify pgrst, 'reload schema';
