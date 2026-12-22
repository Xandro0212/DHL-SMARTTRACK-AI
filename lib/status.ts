import type {
  ComplaintCategory,
  ComplaintStatus,
  ShipmentStatus,
} from "@/lib/constants";

export interface StatusMeta {
  label: string;
  description: string;
  badge: string;
  dot: string;
  hex: string;
}

export const SHIPMENT_STATUS_META: Record<ShipmentStatus, StatusMeta> = {
  "Shipment Created": {
    label: "Shipment Created",
    description: "Data pengiriman sudah dibuat dan menunggu penjemputan paket.",
    badge: "bg-neutral-100 text-neutral-700 ring-neutral-200",
    dot: "bg-neutral-500",
    hex: "#737373",
  },
  "Picked Up": {
    label: "Picked Up",
    description: "Paket sudah dijemput dan sedang menuju fasilitas berikutnya.",
    badge: "bg-blue-50 text-blue-700 ring-blue-200",
    dot: "bg-blue-600",
    hex: "#2563eb",
  },
  "In Transit": {
    label: "In Transit",
    description: "Paket sedang dalam perjalanan menuju tujuan.",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
    hex: "#d97706",
  },
  "Arrived at Facility": {
    label: "Arrived at Facility",
    description: "Paket sudah tiba di fasilitas logistik dan menunggu proses selanjutnya.",
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
    dot: "bg-sky-600",
    hex: "#0284c7",
  },
  "Out for Delivery": {
    label: "Out for Delivery",
    description: "Paket sedang dibawa kurir untuk diantar ke alamat tujuan.",
    badge: "bg-violet-50 text-violet-700 ring-violet-200",
    dot: "bg-violet-600",
    hex: "#7c3aed",
  },
  Delivered: {
    label: "Delivered",
    description: "Paket sudah diterima di alamat tujuan.",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-600",
    hex: "#059669",
  },
  "Delivery Exception": {
    label: "Delivery Exception",
    description: "Terjadi kendala pengiriman yang perlu ditindaklanjuti.",
    badge: "bg-red-50 text-brand-red ring-red-200",
    dot: "bg-brand-red",
    hex: "#D40511",
  },
};

export const COMPLAINT_STATUS_META: Record<ComplaintStatus, { badge: string; hex: string }> = {
  Open: { badge: "bg-amber-50 text-amber-800 ring-amber-200", hex: "#d97706" },
  "In Progress": { badge: "bg-blue-50 text-blue-700 ring-blue-200", hex: "#2563eb" },
  Resolved: { badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", hex: "#059669" },
  Closed: { badge: "bg-neutral-100 text-neutral-700 ring-neutral-200", hex: "#737373" },
};

export const COMPLAINT_CATEGORY_DESCRIPTIONS: Record<ComplaintCategory, string> = {
  "Delayed Delivery": "Paket mengalami keterlambatan dari estimasi.",
  "Package Not Received": "Paket berstatus terkirim tetapi belum diterima.",
  "Damaged Package": "Paket atau isi paket rusak saat diterima.",
  "Incorrect Delivery": "Paket diterima di alamat atau penerima yang salah.",
  "Other Issues": "Kendala lain yang belum tercakup kategori di atas.",
};
