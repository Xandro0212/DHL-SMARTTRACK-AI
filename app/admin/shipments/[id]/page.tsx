import type { Metadata } from "next";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteShipmentButton } from "@/components/admin/DeleteShipmentButton";
import { EventManager } from "@/components/admin/EventManager";
import {
  ShipmentForm,
  type ShipmentCustomerOption,
  type ShipmentFormValues,
} from "@/components/admin/ShipmentForm";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, isUuid } from "@/lib/utils";
import type { Shipment, TrackingEvent } from "@/types";

export const metadata: Metadata = {
  title: "Kelola Pengiriman",
  description: "Edit data pengiriman dan kelola tracking event.",
};

interface ShipmentEditRow extends Shipment {
  tracking_events: TrackingEvent[] | null;
}

export default async function AdminShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireAdmin(`/admin/shipments/${id}`);

  const [shipmentResult, customersResult] = await Promise.all([
    supabase
      .from("shipments")
      .select(
        "id, tracking_number, customer_id, sender_name, receiver_name, origin, destination, status, estimated_delivery, created_at, updated_at, tracking_events(id, shipment_id, location, status, description, event_time, created_at)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "customer")
      .order("full_name", { ascending: true }),
  ]);

  if (shipmentResult.error || customersResult.error) {
    console.error("Admin shipment detail query error:", shipmentResult.error ?? customersResult.error);
    throw new Error("Data pengiriman tidak dapat dimuat dari database.");
  }
  if (!shipmentResult.data) notFound();

  const shipment = shipmentResult.data as unknown as ShipmentEditRow;
  const customers = (customersResult.data ?? []) as ShipmentCustomerOption[];
  const events = shipment.tracking_events ?? [];

  const initialValues: ShipmentFormValues = {
    tracking_number: shipment.tracking_number,
    customer_id: shipment.customer_id,
    sender_name: shipment.sender_name,
    receiver_name: shipment.receiver_name,
    origin: shipment.origin,
    destination: shipment.destination,
    status: shipment.status,
    estimated_delivery: shipment.estimated_delivery ?? "",
  };

  return (
    <div className="space-y-5">
      <Link
        href="/admin/shipments"
        className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-neutral-600 transition hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke Shipment Management
      </Link>

      <PageHeader
        eyebrow="Kelola Pengiriman"
        title={shipment.tracking_number}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ShipmentStatusBadge status={shipment.status} />
            <span>
              {shipment.origin} → {shipment.destination}
            </span>
            <span className="text-neutral-400" aria-hidden="true">
              ·
            </span>
            <span>Diperbarui {formatDateTime(shipment.updated_at)}</span>
          </span>
        }
        actions={
          <>
            <Link
              href={`/tracking?number=${encodeURIComponent(shipment.tracking_number)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles({ variant: "secondary" })}
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              Lihat Tracking
            </Link>
            <DeleteShipmentButton
              shipmentId={shipment.id}
              trackingNumber={shipment.tracking_number}
              redirectTo="/admin/shipments"
            />
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.02fr_0.98fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-base font-bold tracking-tight text-ink">Data Pengiriman</h2>
            <p className="mt-0.5 text-sm text-muted">
              Perubahan status dari status sebelumnya akan otomatis membuat tracking event baru.
            </p>
          </div>
          <ShipmentForm
            key={shipment.id}
            mode="edit"
            shipmentId={shipment.id}
            initialValues={initialValues}
            customers={customers}
          />
        </Card>

        <div className="min-w-0">
          <EventManager
            key={shipment.id}
            shipmentId={shipment.id}
            initialEvents={events}
            currentStatus={shipment.status}
          />
        </div>
      </div>
    </div>
  );
}
