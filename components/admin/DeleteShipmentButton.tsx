"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { buttonStyles } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export function DeleteShipmentButton({
  shipmentId,
  trackingNumber,
  redirectTo,
}: {
  shipmentId: string;
  trackingNumber: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/shipments/${shipmentId}`, { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;

      if (!response.ok) {
        setError(data?.error ?? "Pengiriman gagal dihapus. Silakan coba lagi.");
        return;
      }

      setOpen(false);
      toast({
        title: "Pengiriman dihapus",
        description: data?.message ?? `${trackingNumber} berhasil dihapus.`,
        variant: "success",
      });
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={buttonStyles({ variant: "danger", size: "icon" })}
        aria-label={`Hapus pengiriman ${trackingNumber}`}
        title="Hapus pengiriman"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>

      <ConfirmDialog
        open={open}
        title={`Hapus pengiriman ${trackingNumber}?`}
        description="Pengiriman beserta seluruh tracking event-nya akan dihapus permanen. Pengiriman yang masih memiliki keluhan terkait tidak dapat dihapus."
        confirmLabel={loading ? "Menghapus…" : "Hapus Pengiriman"}
        loading={loading}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!loading) setOpen(false);
        }}
      >
        {error ? (
          <Alert variant="error" title="Penghapusan ditolak">
            {error}
          </Alert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
