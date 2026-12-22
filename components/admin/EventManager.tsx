"use client";

import { Clock, MapPin, Pencil, Plus, Route, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { SHIPMENT_STATUSES, type ShipmentStatus } from "@/lib/constants";
import { SHIPMENT_STATUS_META } from "@/lib/status";
import { fieldErrorClass, inputClass, labelClass, selectClass, textareaClass } from "@/lib/styles";
import {
  cn,
  formatDateTime,
  jakartaInputToIso,
  toJakartaInputValue,
} from "@/lib/utils";
import type { TrackingEvent } from "@/types";

function sortEvents(events: TrackingEvent[]): TrackingEvent[] {
  return [...events].sort(
    (a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime(),
  );
}

interface EventFormValues {
  location: string;
  status: ShipmentStatus;
  description: string;
  event_time: string;
}

function EventFormModal({
  shipmentId,
  event,
  onClose,
  onSaved,
}: {
  shipmentId: string;
  event?: TrackingEvent;
  onClose: () => void;
  onSaved: (saved: TrackingEvent, message: string, warning?: string | null) => void;
}) {
  const [values, setValues] = useState<EventFormValues>({
    location: event?.location ?? "",
    status: event?.status ?? "In Transit",
    description: event?.description ?? "",
    event_time: event ? toJakartaInputValue(event.event_time) : toJakartaInputValue(),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof EventFormValues, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  const update = <K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    setFormError(null);

    const nextErrors: typeof errors = {};
    if (values.location.trim().length < 2) nextErrors.location = "Lokasi minimal 2 karakter.";
    if (values.description.trim().length < 5) nextErrors.description = "Deskripsi minimal 5 karakter.";
    if (values.description.trim().length > 500) nextErrors.description = "Deskripsi maksimal 500 karakter.";
    const isoTime = jakartaInputToIso(values.event_time);
    if (!isoTime) nextErrors.event_time = "Waktu event tidak valid.";
    else if (new Date(isoTime).getTime() > Date.now() + 5 * 60 * 1000) {
      nextErrors.event_time = "Waktu event tidak boleh di masa depan.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !isoTime) return;

    setSubmitting(true);
    try {
      const isEdit = Boolean(event);
      const url = isEdit
        ? `/api/admin/events/${event?.id}`
        : `/api/admin/shipments/${shipmentId}/events`;
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: values.location.trim(),
          status: values.status,
          description: values.description.trim(),
          event_time: isoTime,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            warning?: string | null;
            error?: string;
            data?: TrackingEvent;
            fieldErrors?: Record<string, string[]>;
          }
        | null;

      if (!response.ok || !data?.data) {
        if (data?.fieldErrors) {
          setErrors({
            location: data.fieldErrors.location?.[0],
            status: data.fieldErrors.status?.[0],
            description: data.fieldErrors.description?.[0],
            event_time: data.fieldErrors.event_time?.[0],
          });
        }
        setFormError(data?.error ?? "Event tracking gagal disimpan. Silakan coba lagi.");
        return;
      }

      onSaved(data.data, data.message ?? "Event tracking tersimpan.", data.warning);
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-ink/55 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg animate-enter-up overflow-y-auto rounded-2xl bg-white p-6 shadow-float scrollbar-thin">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-red">Tracking event</p>
            <h2 id="event-modal-title" className="mt-1 text-xl font-extrabold tracking-tight text-ink">
              {event ? "Edit Event Tracking" : "Tambah Event Tracking"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:opacity-50"
            aria-label="Tutup form event"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div>
            <label htmlFor="event-location" className={labelClass}>
              Lokasi <span className="text-brand-red">*</span>
            </label>
            <input
              id="event-location"
              value={values.location}
              onChange={(changeEvent) => update("location", changeEvent.target.value)}
              placeholder="Contoh: Jakarta Transit Hub"
              maxLength={100}
              disabled={submitting}
              aria-invalid={Boolean(errors.location)}
              className={inputClass}
            />
            {errors.location ? <p className={fieldErrorClass}>{errors.location}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-status" className={labelClass}>
                Status event <span className="text-brand-red">*</span>
              </label>
              <select
                id="event-status"
                value={values.status}
                onChange={(changeEvent) => update("status", changeEvent.target.value as ShipmentStatus)}
                disabled={submitting}
                className={selectClass}
              >
                {SHIPMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                {SHIPMENT_STATUS_META[values.status].description}
              </p>
            </div>

            <div>
              <label htmlFor="event-time" className={labelClass}>
                Waktu event (WIB) <span className="text-brand-red">*</span>
              </label>
              <input
                id="event-time"
                type="datetime-local"
                value={values.event_time}
                onChange={(changeEvent) => update("event_time", changeEvent.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(errors.event_time)}
                className={inputClass}
              />
              {errors.event_time ? (
                <p className={fieldErrorClass}>{errors.event_time}</p>
              ) : (
                <p className="mt-1.5 text-xs text-neutral-500">Zona waktu Asia/Jakarta (UTC+7).</p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="event-description" className={labelClass}>
                Deskripsi <span className="text-brand-red">*</span>
              </label>
              <span className="mb-1.5 text-xs tabular-nums text-neutral-400">
                {values.description.length}/500
              </span>
            </div>
            <textarea
              id="event-description"
              rows={3}
              value={values.description}
              onChange={(changeEvent) => update("description", changeEvent.target.value)}
              placeholder="Jelaskan pergerakan atau kendala paket secara singkat dan faktual…"
              maxLength={500}
              disabled={submitting}
              aria-invalid={Boolean(errors.description)}
              className={textareaClass}
            />
            {errors.description ? <p className={fieldErrorClass}>{errors.description}</p> : null}
          </div>

          <div className="rounded-xl bg-neutral-50 p-3.5 text-xs leading-relaxed text-neutral-600 ring-1 ring-line/70">
            Status pengiriman akan diselaraskan otomatis dengan event yang memiliki waktu paling akhir.
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-line transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:opacity-50"
            >
              Batal
            </button>
            <Button type="submit" variant="primary" loading={submitting}>
              {submitting ? "Menyimpan…" : event ? "Simpan Perubahan" : "Tambah Event"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EventManager({
  shipmentId,
  initialEvents,
  currentStatus,
}: {
  shipmentId: string;
  initialEvents: TrackingEvent[];
  currentStatus: ShipmentStatus;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [events, setEvents] = useState<TrackingEvent[]>(() => sortEvents(initialEvents));
  const [modal, setModal] = useState<{ mode: "create" } | { mode: "edit"; event: TrackingEvent } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrackingEvent | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleSaved = (saved: TrackingEvent, message: string, warning?: string | null) => {
    setEvents((current) => sortEvents([...current.filter((item) => item.id !== saved.id), saved]));
    setModal(null);
    toast({
      title: "Tracking event tersimpan",
      description: warning ?? message,
      variant: warning ? "info" : "success",
      duration: warning ? 6000 : 4500,
    });
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/admin/events/${deleteTarget.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as
        | { message?: string; warning?: string | null; error?: string }
        | null;
      if (!response.ok) {
        setDeleteError(data?.error ?? "Event tracking gagal dihapus. Silakan coba lagi.");
        return;
      }
      setEvents((current) => current.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast({
        title: "Event tracking dihapus",
        description: data?.warning ?? data?.message ?? "Status pengiriman telah diselaraskan.",
        variant: data?.warning ? "info" : "success",
      });
      router.refresh();
    } catch {
      setDeleteError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-card">
        <div className="flex flex-col gap-3 border-b border-line/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-ink">
              <Route className="size-[18px] text-neutral-500" aria-hidden="true" />
              Tracking Events
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {events.length} event tercatat · status pengiriman saat ini:{" "}
              <span className="font-semibold text-ink">{currentStatus}</span>
            </p>
          </div>
          <Button type="button" variant="primary" size="sm" onClick={() => setModal({ mode: "create" })}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah Event
          </Button>
        </div>

        {events.length === 0 ? (
          <EmptyState
            icon={Route}
            title="Belum ada tracking event"
            description="Tambahkan event pertama agar pelanggan dapat melihat pergerakan paket pada timeline tracking."
            action={
              <Button type="button" variant="primary" size="sm" onClick={() => setModal({ mode: "create" })}>
                <Plus className="size-4" aria-hidden="true" />
                Tambah Event Pertama
              </Button>
            }
          />
        ) : (
          <ol className="p-5 sm:p-6">
            {events.map((event, index) => {
              const isLatest = index === 0;
              const isLast = index === events.length - 1;
              return (
                <li key={event.id} className="relative flex gap-4 pb-7 last:pb-0">
                  {!isLast ? (
                    <span
                      className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-line"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "relative z-10 mt-0.5 flex size-[23px] shrink-0 items-center justify-center rounded-full ring-4",
                      isLatest ? "bg-brand-yellow ring-brand-yellow/25" : "bg-white ring-canvas",
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cn("size-2.5 rounded-full", isLatest ? "bg-ink" : "bg-neutral-300")}
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn("text-sm font-bold", isLatest ? "text-ink" : "text-neutral-700")}>
                            {event.status}
                          </p>
                          {isLatest ? (
                            <span className="rounded-full bg-brand-yellow/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                              Terbaru
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-neutral-600">{event.description}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="size-3.5 text-brand-red" aria-hidden="true" />
                            {event.location}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="size-3.5" aria-hidden="true" />
                            {formatDateTime(event.event_time)} WIB
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setModal({ mode: "edit", event })}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-semibold text-neutral-600 ring-1 ring-inset ring-line transition hover:bg-neutral-50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
                          aria-label={`Edit event ${event.status} di ${event.location}`}
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(event);
                          }}
                          className="inline-flex size-9 items-center justify-center rounded-lg bg-white text-brand-red ring-1 ring-inset ring-red-200 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30"
                          aria-label={`Hapus event ${event.status} di ${event.location}`}
                          title="Hapus event"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {modal ? (
        <EventFormModal
          key={modal.mode === "edit" ? modal.event.id : "new-event"}
          shipmentId={shipmentId}
          event={modal.mode === "edit" ? modal.event : undefined}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus tracking event ini?"
        description={
          deleteTarget
            ? `Event "${deleteTarget.status}" di ${deleteTarget.location} akan dihapus permanen. Status pengiriman akan diselaraskan dengan event terbaru yang tersisa.`
            : undefined
        }
        confirmLabel={deleting ? "Menghapus…" : "Hapus Event"}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        {deleteError ? (
          <Alert variant="error" title="Penghapusan ditolak">
            {deleteError}
          </Alert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
