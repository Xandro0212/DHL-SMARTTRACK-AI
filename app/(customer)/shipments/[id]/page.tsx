import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrackingResultView } from "@/components/tracking/TrackingResult";
import { requireCustomer } from "@/lib/auth";
import type { ShipmentStatus } from "@/lib/constants";
import { isUuid } from "@/lib/utils";
import type { ShipmentWithEvents, TrackingResult } from "@/types";

export const metadata: Metadata = {
  title: "Detail Pengiriman",
  description: "Detail status, estimasi kedatangan, dan timeline pengiriman paket Anda.",
};

export default async function CustomerShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { user, supabase } = await requireCustomer(`/shipments/${id}`);

  const { data, error } = await supabase
    .from("shipments")
    .select(
      "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at, tracking_events(id, shipment_id, location, status, description, event_time, created_at)",
    )
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Shipment detail query error:", error.message);
    throw new Error("Detail pengiriman tidak dapat dimuat dari database.");
  }
  if (!data) notFound();

  const shipment = data as unknown as ShipmentWithEvents;
  const events = [...(shipment.tracking_events ?? [])]
    .sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime())
    .map((event) => ({
      id: event.id,
      location: event.location,
      status: event.status as ShipmentStatus,
      description: event.description,
      event_time: event.event_time,
    }));

  const trackingResult: TrackingResult = {
    shipment_id: shipment.id,
    tracking_number: shipment.tracking_number,
    status: shipment.status,
    origin: shipment.origin,
    destination: shipment.destination,
    estimated_delivery: shipment.estimated_delivery,
    created_at: shipment.created_at,
    updated_at: shipment.updated_at,
    sender_name: shipment.sender_name,
    receiver_name: shipment.receiver_name,
    events,
    access: "owner",
    is_masked: false,
  };

  return (
    <div className="space-y-5">
      <Link
        href="/shipments"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke My Shipments
      </Link>

      <TrackingResultView result={trackingResult} viewerRole="customer" showDetailAction={false} />
    </div>
  );
}
