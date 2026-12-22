import type { ReactNode } from "react";
import type { ComplaintStatus, ShipmentStatus } from "@/lib/constants";
import { COMPLAINT_STATUS_META, SHIPMENT_STATUS_META } from "@/lib/status";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  className,
  dotClassName,
}: {
  children: ReactNode;
  className?: string;
  dotClassName?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        className,
      )}
    >
      {dotClassName ? (
        <span className={cn("size-1.5 shrink-0 rounded-full", dotClassName)} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}

export function ShipmentStatusBadge({
  status,
  className,
}: {
  status: ShipmentStatus;
  className?: string;
}) {
  const meta = SHIPMENT_STATUS_META[status] ?? SHIPMENT_STATUS_META["Shipment Created"];
  return (
    <Badge className={cn(meta.badge, className)} dotClassName={meta.dot}>
      {status}
    </Badge>
  );
}

export function ComplaintStatusBadge({
  status,
  className,
}: {
  status: ComplaintStatus;
  className?: string;
}) {
  const meta = COMPLAINT_STATUS_META[status] ?? COMPLAINT_STATUS_META.Open;
  return (
    <Badge
      className={cn(meta.badge, className)}
      dotClassName="bg-current opacity-70"
    >
      {status}
    </Badge>
  );
}

export function RoleBadge({ role, className }: { role: "customer" | "admin"; className?: string }) {
  return (
    <Badge
      className={cn(
        role === "admin"
          ? "bg-brand-yellow/15 text-amber-800 ring-brand-yellow/40"
          : "bg-neutral-100 text-neutral-700 ring-neutral-200",
        className,
      )}
    >
      {role === "admin" ? "Admin / CS" : "Customer"}
    </Badge>
  );
}
