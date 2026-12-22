import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  IN_TRANSIT_SHIPMENT_STATUSES,
  PENDING_SHIPMENT_STATUSES,
  SHIPMENT_STATUSES,
  TRACKING_NUMBER_REGEX,
} from "../lib/constants";
import { COMPLAINT_STATUS_META, SHIPMENT_STATUS_META } from "../lib/status";
import {
  buildQueryString,
  formatDate,
  initials,
  jakartaInputToIso,
  maskName,
  normalizeTrackingNumber,
  safeNextPath,
  sanitizeSearchTerm,
  toJakartaInputValue,
} from "../lib/utils";
import {
  chatRequestSchema,
  complaintCreateSchema,
  complaintUpdateSchema,
  fieldErrors,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  shipmentInputSchema,
  trackingEventSchema,
  trackingNumberSchema,
} from "../lib/validations";

const UUID = "11111111-1111-4111-8111-111111111111";
const SHIPMENT_UUID = "10000000-0000-4000-8000-000000000001";

describe("Tracking number", () => {
  it("menormalisasi spasi dan huruf kecil", () => {
    assert.equal(normalizeTrackingNumber(" dhl 123 456 789 "), "DHL123456789");
    assert.equal(TRACKING_NUMBER_REGEX.test("DHL123456789"), true);
  });

  it("menerima input valid dan menolak format lain", () => {
    const ok = trackingNumberSchema.safeParse("dhl123456789");
    assert.equal(ok.success, true);
    if (ok.success) assert.equal(ok.data, "DHL123456789");
    assert.equal(trackingNumberSchema.safeParse("DHL12345").success, false);
    assert.equal(trackingNumberSchema.safeParse("ABC123456789").success, false);
    assert.equal(trackingNumberSchema.safeParse("").success, false);
  });
});

describe("Autentikasi", () => {
  it("login menolak email tidak valid", () => {
    assert.equal(loginSchema.safeParse({ email: "bukan-email", password: "x" }).success, false);
    assert.equal(loginSchema.safeParse({ email: "User@Example.com", password: "rahasia" }).success, true);
  });

  it("register menormalkan email dan memvalidasi password", () => {
    const ok = registerSchema.safeParse({
      full_name: "  Raka Pratama ",
      email: "Customer@Demo.DHL.Test",
      password: "DemoDHL2026",
    });
    assert.equal(ok.success, true);
    if (ok.success) {
      assert.equal(ok.data.email, "customer@demo.dhl.test");
      assert.equal(ok.data.full_name, "Raka Pratama");
    }
    assert.equal(
      registerSchema.safeParse({ full_name: "Raka", email: "a@b.co", password: "password" }).success,
      false,
    );
    assert.equal(
      registerSchema.safeParse({ full_name: "Raka", email: "a@b.co", password: "12345678" }).success,
      false,
    );
    assert.equal(
      registerSchema.safeParse({ full_name: "R", email: "a@b.co", password: "DemoDHL2026" }).success,
      false,
    );
  });
});

describe("Shipment validation", () => {
  const validShipment = {
    tracking_number: "dhl123456799",
    customer_id: UUID,
    sender_name: "Toko Sinar Abadi",
    receiver_name: "Raka Pratama",
    origin: "Jakarta",
    destination: "Surabaya",
    status: "In Transit",
    estimated_delivery: "2026-12-25",
  };

  it("menerima data pengiriman valid dan menormalkan resi", () => {
    const parsed = shipmentInputSchema.safeParse(validShipment);
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.tracking_number, "DHL123456799");
      assert.equal(parsed.data.status, "In Transit");
    }
  });

  it("menolak status, UUID, dan tanggal yang tidak valid", () => {
    assert.equal(shipmentInputSchema.safeParse({ ...validShipment, status: "Lost" }).success, false);
    assert.equal(
      shipmentInputSchema.safeParse({ ...validShipment, customer_id: "bukan-uuid" }).success,
      false,
    );
    assert.equal(
      shipmentInputSchema.safeParse({ ...validShipment, estimated_delivery: "25-12-2026" }).success,
      false,
    );
    assert.equal(
      shipmentInputSchema.safeParse({ ...validShipment, estimated_delivery: "2026-02-31" }).success,
      false,
    );
    assert.equal(shipmentInputSchema.safeParse({ ...validShipment, origin: "J" }).success, false);
  });
});

describe("Tracking event validation", () => {
  const base = {
    location: "Jakarta Transit Hub",
    status: "In Transit",
    description: "Paket diproses di hub transit.",
  };

  it("menerima waktu lampau dan menolak waktu masa depan", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    assert.equal(trackingEventSchema.safeParse({ ...base, event_time: past }).success, true);
    assert.equal(trackingEventSchema.safeParse({ ...base, event_time: future }).success, false);
  });

  it("menolak deskripsi terlalu pendek", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    assert.equal(
      trackingEventSchema.safeParse({ ...base, description: "ok", event_time: past }).success,
      false,
    );
  });
});

describe("Complaint validation", () => {
  it("menerima keluhan valid dan menolak kategori/deskripsi salah", () => {
    const valid = {
      shipment_id: SHIPMENT_UUID,
      category: "Delayed Delivery",
      description: "Paket tertahan lebih dari dua hari di fasilitas tujuan.",
    };
    assert.equal(complaintCreateSchema.safeParse(valid).success, true);
    assert.equal(complaintCreateSchema.safeParse({ ...valid, category: "Lost" }).success, false);
    assert.equal(complaintCreateSchema.safeParse({ ...valid, description: "pendek" }).success, false);
  });

  it("update schema menerima status dan tanggapan opsional", () => {
    assert.equal(complaintUpdateSchema.safeParse({ status: "Resolved", admin_response: "Selesai." }).success, true);
    assert.equal(complaintUpdateSchema.safeParse({ status: "Closed", admin_response: null }).success, true);
    assert.equal(complaintUpdateSchema.safeParse({ status: "Done" }).success, false);
  });

  it("mengumpulkan fieldErrors per field", () => {
    const result = complaintCreateSchema.safeParse({ shipment_id: "x", category: "Lost", description: "a" });
    assert.equal(result.success, false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      assert.ok(errors.shipment_id?.length);
      assert.ok(errors.category?.length);
      assert.ok(errors.description?.length);
    }
  });
});

describe("Chat & profile validation", () => {
  it("membatasi panjang pesan chat", () => {
    assert.equal(chatRequestSchema.safeParse({ message: "Halo" }).success, true);
    assert.equal(chatRequestSchema.safeParse({ message: "   " }).success, false);
    assert.equal(chatRequestSchema.safeParse({ message: "a".repeat(1501) }).success, false);
    assert.equal(chatRequestSchema.safeParse({ message: "Halo", shipment_id: null }).success, true);
    assert.equal(chatRequestSchema.safeParse({ message: "Halo", shipment_id: "x" }).success, false);
  });

  it("membedakan aksi update profil", () => {
    assert.equal(profileUpdateSchema.safeParse({ action: "update_name", full_name: "Nama Baru" }).success, true);
    assert.equal(
      profileUpdateSchema.safeParse({
        action: "change_password",
        current_password: "lama12345",
        new_password: "baru12345",
      }).success,
      true,
    );
    assert.equal(
      profileUpdateSchema.safeParse({
        action: "change_password",
        current_password: "lama12345",
        new_password: "lemah",
      }).success,
      false,
    );
  });
});

describe("Utility", () => {
  it("menyamarkan nama dan membuat inisial", () => {
    assert.equal(maskName("Raka Pratama"), "R*** P***");
    assert.equal(maskName(""), "—");
    assert.equal(initials("Admin Customer Service"), "AC");
    assert.equal(initials(null), "?");
  });

  it("mencegah open redirect pada parameter next", () => {
    assert.equal(safeNextPath("/admin/shipments?status=In+Transit"), "/admin/shipments?status=In+Transit");
    assert.equal(safeNextPath("https://evil.example"), "/dashboard");
    assert.equal(safeNextPath("//evil.example"), "/dashboard");
    assert.equal(safeNextPath("/api/admin/analytics"), "/dashboard");
    assert.equal(safeNextPath("/login"), "/dashboard");
    assert.equal(safeNextPath(undefined), "/dashboard");
  });

  it("mengonversi waktu Jakarta ke UTC dan sebaliknya", () => {
    assert.equal(jakartaInputToIso("2026-12-22T10:30"), "2026-12-22T03:30:00.000Z");
    assert.equal(jakartaInputToIso("2026-12-22T10:30:15"), "2026-12-22T03:30:15.000Z");
    assert.equal(jakartaInputToIso("2026-12-22 10:30"), null);
    assert.equal(toJakartaInputValue("2026-12-22T03:30:00.000Z"), "2026-12-22T10:30");
  });

  it("memformat tanggal pada zona waktu Asia/Jakarta", () => {
    assert.equal(formatDate("2026-12-22T18:00:00.000Z"), "23 Des 2026");
    assert.equal(formatDate(null), "—");
  });

  it("membersihkan kata kunci dan membangun query string", () => {
    assert.equal(sanitizeSearchTerm("  DHL123%_,(Jakarta)  "), "DHL123 Jakarta");
    assert.equal(buildQueryString({ q: "DHL 1", status: "", page: 2 }), "?q=DHL+1&page=2");
  });
});

describe("Metadata status", () => {
  it("setiap status pengiriman dan keluhan memiliki metadata", () => {
    for (const status of SHIPMENT_STATUSES) {
      assert.ok(SHIPMENT_STATUS_META[status].hex.startsWith("#"));
      assert.ok(SHIPMENT_STATUS_META[status].description.length > 10);
    }
    for (const status of COMPLAINT_STATUSES) {
      assert.ok(COMPLAINT_STATUS_META[status].badge.length > 0);
    }
  });

  it("kategori keluhan lengkap dan definisi agregat konsisten", () => {
    assert.equal(COMPLAINT_CATEGORIES.length, 5);
    assert.deepEqual([...PENDING_SHIPMENT_STATUSES], ["Shipment Created", "Picked Up"]);
    assert.deepEqual([...IN_TRANSIT_SHIPMENT_STATUSES], [
      "In Transit",
      "Arrived at Facility",
      "Out for Delivery",
    ]);
  });
});
