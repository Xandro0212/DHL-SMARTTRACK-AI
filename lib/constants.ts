export const SHIPMENT_STATUSES = [
  "Shipment Created",
  "Picked Up",
  "In Transit",
  "Arrived at Facility",
  "Out for Delivery",
  "Delivered",
  "Delivery Exception",
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const COMPLAINT_CATEGORIES = [
  "Delayed Delivery",
  "Package Not Received",
  "Damaged Package",
  "Incorrect Delivery",
  "Other Issues",
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const USER_ROLES = ["customer", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CHAT_SENDERS = ["user", "assistant"] as const;
export type ChatSender = (typeof CHAT_SENDERS)[number];

/** Format nomor resi yang diterima sistem (contoh: DHL123456789). */
export const TRACKING_NUMBER_REGEX = /^DHL[0-9]{9,12}$/;
/** Pola global untuk mendeteksi nomor resi di dalam pesan chatbot. */
export const TRACKING_NUMBER_GLOBAL_REGEX = /\bDHL[0-9]{9,12}\b/gi;

export const PENDING_SHIPMENT_STATUSES: readonly ShipmentStatus[] = [
  "Shipment Created",
  "Picked Up",
];

export const IN_TRANSIT_SHIPMENT_STATUSES: readonly ShipmentStatus[] = [
  "In Transit",
  "Arrived at Facility",
  "Out for Delivery",
];

export const ACTIVE_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "Open",
  "In Progress",
];

export const RESOLVED_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "Resolved",
  "Closed",
];

export const DEFAULT_PAGE_SIZE = 8;
export const ADMIN_PAGE_SIZE = 10;

export const MAX_CHAT_MESSAGE_LENGTH = 1500;
export const CHAT_HISTORY_LIMIT = 12;
export const CHAT_RATE_LIMIT_MAX = 20;
export const CHAT_RATE_LIMIT_WINDOW_MS = 60_000;

/** Nomor resi dummy dari supabase/seed.sql untuk membantu demo. */
export const DEMO_TRACKING_NUMBERS = [
  "DHL123456789",
  "DHL123456793",
  "DHL123456801",
] as const;

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
export const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
