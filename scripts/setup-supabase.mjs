/**
 * Setup database Supabase tanpa copy-paste SQL.
 *
 * Script ini terhubung langsung ke PostgreSQL Supabase memakai DATABASE_URL,
 * lalu menjalankan:
 *   1. supabase/migrations/20261222000000_init_smarttrack.sql
 *   2. supabase/seed.sql
 * Keduanya idempotent sehingga aman dijalankan ulang.
 *
 * Cara pakai:
 *   1. Tambahkan DATABASE_URL ke .env.local (connection string Session pooler / Direct).
 *   2. npm run db:setup
 *
 * DATABASE_URL berisi password database — JANGAN di-commit atau dibagikan.
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const root = process.cwd();
const migrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "20261222000000_init_smarttrack.sql",
);
const seedPath = path.join(root, "supabase", "seed.sql");
const envPath = path.join(root, ".env.local");

function readEnvFile(filePath) {
  const values = {};
  if (!fs.existsSync(filePath)) return values;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    values[key] = value;
  }
  return values;
}

function fail(message, hints = []) {
  console.error(`\nGAGAL: ${message}`);
  for (const hint of hints) console.error(`  - ${hint}`);
  process.exit(1);
}

const envValues = readEnvFile(envPath);
const databaseUrl = (process.env.DATABASE_URL || envValues.DATABASE_URL || "").trim();

if (!databaseUrl) {
  fail("DATABASE_URL belum diisi.", [
    "Buka Supabase Dashboard -> tombol Connect -> tab Connection string -> pilih Session pooler.",
    "Salin URI, ganti [YOUR-PASSWORD] dengan password database yang dibuat saat membuat project.",
    "Tambahkan baris berikut ke .env.local (file ini sudah di-ignore Git):",
    "  DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres",
    "Jalankan ulang: npm run db:setup",
    "Jangan kirim DATABASE_URL/password ke siapa pun.",
  ]);
}

let parsedUrl;
try {
  parsedUrl = new URL(databaseUrl);
} catch {
  fail("Format DATABASE_URL tidak valid (bukan URI PostgreSQL).", [
    "Pastikan diawali postgresql:// atau postgres:// dan tidak ada spasi/baris baru.",
    "Jika password mengandung karakter khusus (@ # : / ?), ubah ke bentuk URL-encoded.",
  ]);
}

if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
  fail("DATABASE_URL harus memakai protokol postgresql:// atau postgres://.", []);
}

if (parsedUrl.password.includes("[") || parsedUrl.password.includes("<")) {
  fail("Password pada DATABASE_URL masih berupa placeholder.", [
    "Ganti [YOUR-PASSWORD] dengan password database asli milik project Supabase Anda.",
  ]);
}

if (!fs.existsSync(migrationPath) || !fs.existsSync(seedPath)) {
  fail("File migration atau seed tidak ditemukan.", [
    "Jalankan script ini dari folder root project (folder yang berisi package.json).",
  ]);
}

const migrationSql = fs.readFileSync(migrationPath, "utf8");
const seedSql = fs.readFileSync(seedPath, "utf8");

console.log("Menghubungkan ke database Supabase…");
const client = new Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20_000,
});

try {
  await client.connect();
} catch (error) {
  const raw = String(error?.message ?? error);
  const hints = [];
  if (/password authentication failed/i.test(raw)) {
    hints.push("Password database salah. Periksa kembali password yang dipakai di DATABASE_URL.");
  } else if (/ENOTFOUND|getaddrinfo/i.test(raw)) {
    hints.push("Host tidak ditemukan. Pastikan connection string disalin lengkap dari Supabase Connect.");
  } else if (/ECONNREFUSED|ETIMEDOUT|timeout/i.test(raw)) {
    hints.push("Koneksi ditolak/timeout. Coba gunakan Session pooler (port 5432) atau periksa jaringan.");
  } else if (/Tenant or user not found/i.test(raw)) {
    hints.push("Username pooler salah. Gunakan format postgres.<project-ref> dari connection string Supabase.");
  } else if (/SASL|SCRAM|client password must be a string/i.test(raw)) {
    hints.push("Format password/URI bermasalah. Pastikan password sudah diganti dan karakter khusus di-URL-encode.");
  }
  console.error(`\nGAGAL terhubung: ${raw}`);
  for (const hint of hints) console.error(`  - ${hint}`);
  process.exit(1);
}

console.log("Terhubung.");
console.log("1/2 Menjalankan migration (tabel, index, fungsi, trigger, RLS)…");
try {
  await client.query(migrationSql);
  console.log("    Migration selesai.");
} catch (error) {
  console.error(`\nGAGAL menjalankan migration: ${error?.message ?? error}`);
  if (error?.position) console.error(`  Posisi karakter: ${error.position}`);
  await client.end().catch(() => {});
  process.exit(1);
}

console.log("2/2 Menjalankan seed (3 akun demo, 24 shipment, 129 event, 9 keluhan)…");
try {
  await client.query(seedSql);
  console.log("    Seed selesai.");
} catch (error) {
  console.error(`\nGAGAL menjalankan seed: ${error?.message ?? error}`);
  if (error?.position) console.error(`  Posisi karakter: ${error.position}`);
  await client.end().catch(() => {});
  process.exit(1);
}

console.log("\nVerifikasi hasil:");
const tables = ["profiles", "shipments", "tracking_events", "complaints"];
for (const table of tables) {
  const result = await client.query(`select count(*)::int as count from public.${table}`);
  console.log(`  ${table.padEnd(16)} : ${result.rows[0].count}`);
}

const rls = await client.query(`
  select count(*)::int as count
  from pg_class
  where relnamespace = 'public'::regnamespace
    and relname in ('profiles','shipments','tracking_events','complaints','chat_messages')
    and relrowsecurity = true
`);
console.log(`  RLS aktif pada   : ${rls.rows[0].count}/5 tabel`);

await client.end();
console.log("\nSELESAI. Database Supabase siap dipakai. Lanjutkan dengan mengisi NEXT_PUBLIC_SUPABASE_URL di .env.local lalu jalankan: npm run dev");
