/**
 * Verifikasi SQL DHL SmartTrack AI memakai PGlite (PostgreSQL WASM).
 *
 * Tujuan: menguji syntax migration + seed, idempotensi, jumlah data dummy,
 * konsistensi status/event, serta perilaku RLS untuk anon, customer, dan admin
 * tanpa membutuhkan project Supabase.
 *
 * Catatan: skema `auth`, role, dan fungsi `extensions.crypt/gen_salt` distub
 * karena PGlite bukan Supabase/GoTrue. Password demo tidak diuji di sini;
 * verifikasi login nyata tetap dilakukan manual dengan Supabase.
 *
 * Jalankan: npm run test:sql
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const repo = process.argv[2] ?? process.cwd();
const migrationPath = path.join(repo, "supabase", "migrations", "20261222000000_init_smarttrack.sql");
const seedPath = path.join(repo, "supabase", "seed.sql");
const stripExtension = (sql) => sql.replace(/create extension if not exists pgcrypto[^;]*;/gi, "-- [test] pgcrypto extension skipped");
const migration = stripExtension(fs.readFileSync(migrationPath, "utf8"));
const seed = stripExtension(fs.readFileSync(seedPath, "utf8"));

const db = new PGlite();
const results = [];
const pass = (name, detail = "") => {
  results.push({ name, ok: true });
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
};

async function one(sql, params = []) {
  const res = await db.query(sql, params);
  return res.rows[0];
}
async function scalar(sql, params = []) {
  const row = await one(sql, params);
  return Object.values(row)[0];
}

try {
  // --- Stub skema Supabase untuk PGlite -------------------------------------
  await db.exec(`
    create schema auth;
    create schema extensions;
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;

    create table auth.users (
      instance_id uuid,
      id uuid primary key,
      aud text,
      role text,
      email text unique,
      encrypted_password text,
      email_confirmed_at timestamptz,
      raw_app_meta_data jsonb,
      raw_user_meta_data jsonb,
      created_at timestamptz,
      updated_at timestamptz,
      confirmation_token text,
      recovery_token text,
      email_change_token_new text,
      email_change text
    );
    create table auth.identities (
      id uuid primary key default gen_random_uuid(),
      provider_id text not null,
      user_id uuid not null,
      identity_data jsonb not null,
      provider text not null,
      last_sign_in_at timestamptz,
      created_at timestamptz,
      updated_at timestamptz,
      unique (provider_id, provider)
    );
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid
    $$;
    create or replace function auth.role() returns text language sql stable as $$
      select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '')
    $$;
    create or replace function extensions.gen_salt(text, integer default 6) returns text language sql as $$
      select 'stub-salt'::text
    $$;
    create or replace function extensions.crypt(text, text) returns text language sql as $$
      select 'stub-hash:' || $1
    $$;
  `);
  pass("Stub auth schema, roles, dan pgcrypto dibuat");

  // --- Migration 1x + seed 1x ------------------------------------------------
  await db.exec(migration);
  pass("Migration pertama berhasil dijalankan (syntax, tabel, index, fungsi, trigger, policy)");

  await db.exec(`
    grant usage on schema public to anon, authenticated, service_role;
    grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
    grant execute on all functions in schema public to anon, authenticated, service_role;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on all functions in schema auth to anon, authenticated, service_role;
  `);

  // Jalankan seed per statement top-level agar error mudah dilacak.
  const splitStatements = (sql) => {
    const lines = sql.split(/\r?\n/);
    const stmts = [];
    let cur = [];
    let inDollar = false;
    for (const line of lines) {
      cur.push(line);
      const count = (line.match(/\$\$/g) || []).length;
      if (count % 2 === 1) inDollar = !inDollar;
      if (!inDollar && /;\s*$/.test(line)) {
        stmts.push(cur.join("\n"));
        cur = [];
      }
    }
    if (cur.join("").trim()) stmts.push(cur.join("\n"));
    return stmts;
  };
  const seedStatements = splitStatements(seed);
  for (let i = 0; i < seedStatements.length; i += 1) {
    try {
      await db.exec(seedStatements[i]);
    } catch (error) {
      console.error(`Seed statement #${i} gagal. Head: ${seedStatements[i].slice(0, 300)}`);
      console.error("Error detail:", error?.message, "position:", error?.position, "code:", error?.code);
      throw error;
    }
  }
  pass(`Seed pertama berhasil dijalankan (${seedStatements.length} statement)`);

  // --- Verifikasi data seed --------------------------------------------------
  const counts = {
    profiles: await scalar("select count(*)::int from public.profiles"),
    shipments: await scalar("select count(*)::int from public.shipments"),
    events: await scalar("select count(*)::int from public.tracking_events"),
    complaints: await scalar("select count(*)::int from public.complaints"),
    chat: await scalar("select count(*)::int from public.chat_messages"),
    users: await scalar("select count(*)::int from auth.users"),
    identities: await scalar("select count(*)::int from auth.identities"),
  };
  assert.deepEqual(counts, { profiles: 3, shipments: 24, events: 129, complaints: 9, chat: 0, users: 3, identities: 3 });
  pass("Jumlah data seed sesuai", JSON.stringify(counts));

  const statusRows = (await db.query("select status, count(*)::int as c from public.shipments group by status")).rows;
  const statusMap = Object.fromEntries(statusRows.map((r) => [r.status, r.c]));
  assert.deepEqual(statusMap, {
    Delivered: 11,
    "In Transit": 3,
    "Arrived at Facility": 2,
    "Out for Delivery": 2,
    "Delivery Exception": 2,
    "Shipment Created": 2,
    "Picked Up": 2,
  });
  pass("Distribusi status shipment sesuai", JSON.stringify(statusMap));

  const c1Shipments = await scalar("select count(*)::int from public.shipments where customer_id = '11111111-1111-4111-8111-111111111111'");
  const c2Shipments = await scalar("select count(*)::int from public.shipments where customer_id = '22222222-2222-4222-8222-222222222222'");
  assert.equal(c1Shipments, 15);
  assert.equal(c2Shipments, 9);
  pass("Kepemilikan shipment sesuai", `customer1=${c1Shipments}, customer2=${c2Shipments}`);

  const complaintStats = (await db.query("select status, count(*)::int as c from public.complaints group by status")).rows;
  const complaintMap = Object.fromEntries(complaintStats.map((r) => [r.status, r.c]));
  assert.deepEqual(complaintMap, { Open: 2, "In Progress": 2, Resolved: 2, Closed: 3 });
  pass("Distribusi status keluhan sesuai", JSON.stringify(complaintMap));

  const latestMismatch = await scalar(`
    select count(*)::int from public.shipments s
    where s.status <> (
      select e.status from public.tracking_events e
      where e.shipment_id = s.id order by e.event_time desc limit 1
    )
  `);
  assert.equal(latestMismatch, 0);
  pass("Status setiap shipment cocok dengan event tracking terbaru");

  const futureEvents = await scalar("select count(*)::int from public.tracking_events where event_time > now()");
  assert.equal(futureEvents, 0);
  pass("Tidak ada tracking event di masa depan");

  const roleMismatch = await scalar("select count(*)::int from public.profiles where role = 'admin' and email <> 'admin@demo.dhl.test'");
  assert.equal(roleMismatch, 0);
  assert.equal(await scalar("select role from public.profiles where email = 'admin@demo.dhl.test'"), "admin");
  pass("Role admin seed benar");

  // --- Idempotency: jalankan migration + seed lagi ---------------------------
  await db.exec("begin");
  await db.exec(migration);
  await db.exec(seed);
  await db.exec("commit");
  const countsAfter = {
    profiles: await scalar("select count(*)::int from public.profiles"),
    shipments: await scalar("select count(*)::int from public.shipments"),
    events: await scalar("select count(*)::int from public.tracking_events"),
    complaints: await scalar("select count(*)::int from public.complaints"),
    users: await scalar("select count(*)::int from auth.users"),
    identities: await scalar("select count(*)::int from auth.identities"),
  };
  assert.deepEqual(countsAfter, { profiles: 3, shipments: 24, events: 129, complaints: 9, users: 3, identities: 3 });
  pass("Migration + seed aman dijalankan ulang (idempotent), jumlah data tetap");

  // --- RLS aktif & jumlah policy --------------------------------------------
  const rls = (await db.query(`
    select relname, relrowsecurity from pg_class
    where relnamespace = 'public'::regnamespace
      and relname in ('profiles','shipments','tracking_events','complaints','chat_messages')
    order by relname
  `)).rows;
  assert.equal(rls.length, 5);
  assert.ok(rls.every((r) => r.relrowsecurity === true));
  const policyCount = await scalar("select count(*)::int from pg_policies where schemaname = 'public'");
  assert.equal(policyCount, 18);
  pass("RLS aktif di 5 tabel dan 18 policy terpasang");

  // Helper transaksi dengan role + JWT claims
  const C1 = "11111111-1111-4111-8111-111111111111";
  const C2 = "22222222-2222-4222-8222-222222222222";
  const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const claims = (sub, role = "authenticated") => JSON.stringify({ sub, role });

  async function withRole(role, jwt, fn) {
    await db.exec("begin");
    try {
      await db.exec(`set local role ${role}`);
      if (jwt) {
        await db.query("select set_config('request.jwt.claims', $1, true)", [jwt]);
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [JSON.parse(jwt).sub ?? ""]);
        await db.query("select set_config('request.jwt.claim.role', $1, true)", [JSON.parse(jwt).role ?? ""]);
      } else {
        await db.query("select set_config('request.jwt.claims', '', true)");
        await db.query("select set_config('request.jwt.claim.sub', '', true)");
        await db.query("select set_config('request.jwt.claim.role', '', true)");
      }
      const result = await fn();
      await db.exec("rollback");
      return result;
    } catch (error) {
      try { await db.exec("rollback"); } catch {}
      throw error;
    }
  }
  async function expectFailure(role, jwt, fn) {
    let failed = false;
    let code = null;
    try {
      await withRole(role, jwt, fn);
    } catch (error) {
      failed = true;
      code = error.code ?? null;
    }
    return { failed, code };
  }

  // --- Anon ------------------------------------------------------------------
  await withRole("anon", claims("00000000-0000-0000-0000-000000000000", "anon"), async () => {
    assert.equal(await scalar("select count(*)::int from public.shipments"), 0);
    assert.equal(await scalar("select count(*)::int from public.profiles"), 0);
    assert.equal(await scalar("select count(*)::int from public.complaints"), 0);
    assert.equal(await scalar("select count(*)::int from public.chat_messages"), 0);
  });
  pass("Anon tidak dapat membaca baris apa pun lewat tabel (0 baris di semua tabel)");

  // --- Customer 1 ------------------------------------------------------------
  await withRole("authenticated", claims(C1), async () => {
    assert.equal(await scalar("select count(*)::int from public.shipments"), 15);
    assert.equal(await scalar("select count(*)::int from public.shipments where customer_id = $1", [C2]), 0);
    assert.equal(await scalar("select count(*)::int from public.profiles"), 1);
    assert.equal(await scalar("select count(*)::int from public.complaints"), 5);
    assert.equal(await scalar("select count(*)::int from public.complaints where customer_id = $1", [C2]), 0);
    // akses event hanya untuk shipment milik sendiri
    const otherEventCount = await scalar(`
      select count(*)::int from public.tracking_events e
      where e.shipment_id = '10000000-0000-4000-8000-000000000006'
    `);
    assert.equal(otherEventCount, 0);
    assert.ok(await scalar("select count(*)::int from public.tracking_events") > 0);
    // update data orang lain tidak mengenai baris apa pun
    const upd = await db.query("update public.shipments set destination = 'Hacked' where id = '10000000-0000-4000-8000-000000000006' returning id");
    assert.equal(upd.rows.length, 0);
    const del = await db.query("delete from public.shipments where id = '10000000-0000-4000-8000-000000000006' returning id");
    assert.equal(del.rows.length, 0);
    // update nama sendiri boleh, role sendiri tidak
    const ownName = await db.query("update public.profiles set full_name = 'Raka P.' where id = $1 returning id", [C1]);
    assert.equal(ownName.rows.length, 1);
  });
  pass("Customer hanya melihat/mengubah datanya sendiri (15 shipment, 5 keluhan, 1 profil, event sendiri)");

  const roleEscalation = await expectFailure("authenticated", claims(C1), async () => {
    await db.query("update public.profiles set role = 'admin' where id = $1", [C1]);
  });
  assert.equal(roleEscalation.failed, true);
  assert.equal(roleEscalation.code, "42501");
  pass("Customer ditolak (42501) saat mencoba menaikkan role menjadi admin");

  const emailChange = await expectFailure("authenticated", claims(C1), async () => {
    await db.query("update public.profiles set email = 'owned@evil.test' where id = $1", [C1]);
  });
  assert.equal(emailChange.failed, true);
  pass("Customer ditolak saat mencoba mengubah email profil");

  const customerInsertShipment = await expectFailure("authenticated", claims(C1), async () => {
    await db.query(`
      insert into public.shipments (tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery)
      values ('DHL999999999', $1, 'A', 'B', 'Jakarta', 'Bogor', 'Shipment Created', current_date)
    `, [C1]);
  });
  assert.equal(customerInsertShipment.failed, true);
  pass("Customer ditolak saat mencoba membuat shipment");

  const customerInsertOtherComplaint = await expectFailure("authenticated", claims(C1), async () => {
    await db.query(`
      insert into public.complaints (customer_id, shipment_id, category, description)
      values ($1, '10000000-0000-4000-8000-000000000006', 'Other Issues', 'Mencoba membuat keluhan untuk paket orang lain.')
    `, [C1]);
  });
  assert.equal(customerInsertOtherComplaint.failed, true);
  pass("Customer ditolak saat membuat keluhan untuk paket milik customer lain");

  await withRole("authenticated", claims(C1), async () => {
    const ins = await db.query(`
      insert into public.complaints (customer_id, shipment_id, category, description)
      values ($1, '10000000-0000-4000-8000-000000000001', 'Other Issues', 'Keluhan uji untuk paket milik sendiri.')
      returning id, status
    `, [C1]);
    assert.equal(ins.rows.length, 1);
    assert.equal(ins.rows[0].status, "Open");
    // customer tidak dapat mengubah status/tanggapan keluhan
    const upd = await db.query("update public.complaints set status = 'Closed' where id = $1 returning id", [ins.rows[0].id]);
    assert.equal(upd.rows.length, 0);
  });
  pass("Customer dapat membuat keluhan untuk paket sendiri, tetapi tidak dapat mengubah status/tanggapan");

  await withRole("authenticated", claims(C1), async () => {
    const userMsg = await db.query(`
      insert into public.chat_messages (customer_id, shipment_id, sender, message)
      values ($1, '10000000-0000-4000-8000-000000000001', 'user', 'Halo, ini pesan pengguna.')
      returning id
    `, [C1]);
    assert.equal(userMsg.rows.length, 1);
    const own = await scalar("select count(*)::int from public.chat_messages");
    assert.equal(own, 1);
  });
  pass("Customer dapat menyimpan pesan chat miliknya (sender=user) dan hanya melihat chat sendiri");

  const fakeAssistant = await expectFailure("authenticated", claims(C1), async () => {
    await db.query(`
      insert into public.chat_messages (customer_id, shipment_id, sender, message)
      values ($1, null, 'assistant', 'Jawaban palsu dari client.')
    `, [C1]);
  });
  assert.equal(fakeAssistant.failed, true);
  pass("Client ditolak saat mencoba menyisipkan pesan sender=assistant (anti pemalsuan jawaban AI)");

  const chatOtherShipment = await expectFailure("authenticated", claims(C1), async () => {
    await db.query(`
      insert into public.chat_messages (customer_id, shipment_id, sender, message)
      values ($1, '10000000-0000-4000-8000-000000000006', 'user', 'Halo')
    `, [C1]);
  });
  assert.equal(chatOtherShipment.failed, true);
  pass("Customer ditolak saat mengaitkan chat dengan shipment milik customer lain");

  // --- Customer 2 ------------------------------------------------------------
  await withRole("authenticated", claims(C2), async () => {
    assert.equal(await scalar("select count(*)::int from public.shipments"), 9);
    assert.equal(await scalar("select count(*)::int from public.complaints"), 4);
  });
  pass("Customer 2 hanya melihat 9 shipment dan 4 keluhan miliknya");

  // --- Admin -----------------------------------------------------------------
  await withRole("authenticated", claims(ADMIN), async () => {
    assert.equal(await scalar("select count(*)::int from public.shipments"), 24);
    assert.equal(await scalar("select count(*)::int from public.profiles"), 3);
    assert.equal(await scalar("select count(*)::int from public.complaints"), 9);
    assert.ok((await scalar("select count(*)::int from public.tracking_events")) === 129);
    const upd = await db.query("update public.complaints set status = 'In Progress', admin_response = 'Sedang kami tindak lanjuti.' where id = '30000000-0000-4000-8000-000000000001' returning id, status");
    assert.equal(upd.rows.length, 1);
    const insEvent = await db.query(`
      insert into public.tracking_events (shipment_id, location, status, description, event_time)
      values ('10000000-0000-4000-8000-000000000008', 'Jakarta Gateway', 'In Transit', 'Paket dalam perjalanan menuju hub.', now() - interval '1 hour')
      returning id
    `);
    assert.equal(insEvent.rows.length, 1);
  });
  pass("Admin dapat membaca semua data, mengubah keluhan, dan menambah tracking event");

  const deleteWithComplaints = await expectFailure("authenticated", claims(ADMIN), async () => {
    await db.query("delete from public.shipments where id = '10000000-0000-4000-8000-000000000004'");
  });
  assert.equal(deleteWithComplaints.failed, true);
  assert.ok(["23001", "23503"].includes(deleteWithComplaints.code), `kode tak terduga: ${deleteWithComplaints.code}`);
  pass(`Hapus shipment yang masih memiliki keluhan ditolak oleh foreign key (${deleteWithComplaints.code})`);

  // --- Trigger handle_new_user ----------------------------------------------
  await db.exec("begin");
  try {
    await db.query(`
      insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'new.user@demo.dhl.test', 'x', now(), '{"provider":"email"}', '{"full_name":"Pengguna Baru"}', now(), now(), '', '', '', '')
    `);
    const newProfile = await one("select full_name, role, email from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'");
    assert.equal(newProfile.full_name, "Pengguna Baru");
    assert.equal(newProfile.role, "customer");
    assert.equal(newProfile.email, "new.user@demo.dhl.test");
  } finally {
    await db.exec("rollback");
  }
  pass("Trigger handle_new_user membuat profil customer otomatis untuk user baru");

  console.log(`\nSEMUA ${results.length} PEMERIKSAAN SQL LULUS`);
} catch (error) {
  console.error("\nVERIFIKASI GAGAL:", error?.message ?? error);
  if (error?.stack) console.error(error.stack.split("\n").slice(0, 6).join("\n"));
  process.exitCode = 1;
} finally {
  await db.close();
}
