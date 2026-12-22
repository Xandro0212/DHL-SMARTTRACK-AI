import type {
  ChatSender,
  ComplaintCategory,
  ComplaintStatus,
  ShipmentStatus,
  UserRole,
} from "@/lib/constants";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface Shipment {
  id: string;
  tracking_number: string;
  customer_id: string;
  sender_name: string;
  receiver_name: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrackingEvent {
  id: string;
  shipment_id: string;
  location: string;
  status: ShipmentStatus;
  description: string;
  event_time: string;
  created_at: string;
}

export interface Complaint {
  id: string;
  customer_id: string;
  shipment_id: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  customer_id: string;
  shipment_id: string | null;
  sender: ChatSender;
  message: string;
  created_at: string;
}

export interface ShipmentWithEvents extends Shipment {
  tracking_events: TrackingEvent[];
}

export interface ShipmentWithCustomer extends Shipment {
  profiles: Pick<Profile, "full_name" | "email"> | null;
}

export interface ComplaintWithShipment extends Complaint {
  shipments: Pick<
    Shipment,
    "tracking_number" | "status" | "origin" | "destination" | "estimated_delivery"
  > | null;
}

export interface ComplaintWithRelations extends Complaint {
  shipments: Pick<
    Shipment,
    "id" | "tracking_number" | "status" | "origin" | "destination" | "estimated_delivery"
  > | null;
  profiles: Pick<Profile, "full_name" | "email"> | null;
}

/** Data tracking yang aman dikirim ke publik (nama disamarkan bila bukan pemilik/admin). */
export interface TrackingResult {
  /** Hanya diisi untuk pemilik paket atau admin; dihapus dari respons API publik. */
  shipment_id?: string;
  tracking_number: string;
  status: ShipmentStatus;
  origin: string;
  destination: string;
  estimated_delivery: string | null;
  created_at: string;
  updated_at: string;
  sender_name: string;
  receiver_name: string;
  events: Pick<
    TrackingEvent,
    "id" | "location" | "status" | "description" | "event_time"
  >[];
  access: "public" | "owner" | "admin";
  is_masked: boolean;
}

export interface AnalyticsData {
  totals: {
    shipments: number;
    delivered: number;
    in_transit: number;
    pending: number;
    exceptions: number;
    complaints: number;
    active_complaints: number;
    resolved_complaints: number;
  };
  shipments_by_status: Record<ShipmentStatus, number>;
  complaints_by_status: Record<ComplaintStatus, number>;
  complaints_by_category: Record<ComplaintCategory, number>;
  monthly_shipments: { month: string; label: string; count: number }[];
  generated_at: string;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
  fieldErrors?: Record<string, string[]>;
}
