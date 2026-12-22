"use client";

import {
  Bot,
  ClipboardList,
  Database,
  Package,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useAutoScroll } from "@/hooks/use-auto-scroll";
import { ShipmentStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import {
  MAX_CHAT_MESSAGE_LENGTH,
  type ChatSender,
  type ShipmentStatus,
} from "@/lib/constants";
import { cn, formatTime } from "@/lib/utils";

export interface ChatViewMessage {
  id: string;
  shipment_id: string | null;
  sender: ChatSender;
  message: string;
  created_at: string;
}

export interface ChatShipmentOption {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
}

interface ChatResponse {
  reply?: string;
  error?: string;
  userMessage?: ChatViewMessage;
  assistantMessage?: ChatViewMessage;
}

function MessageBubble({ message }: { message: ChatViewMessage }) {
  const isUser = message.sender === "user";

  if (isUser) {
    return (
      <div className="flex flex-col items-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-ink px-4 py-3 text-sm leading-relaxed text-white shadow-sm sm:max-w-[78%]">
          <p className="whitespace-pre-wrap break-words">{message.message}</p>
        </div>
        <p className="mt-1.5 pr-1 text-[11px] text-neutral-400">Anda · {formatTime(message.created_at)}</p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-ink shadow-sm ring-1 ring-black/5">
        <Bot className="size-[18px]" aria-hidden="true" />
      </div>
      <div className="min-w-0 max-w-[88%] sm:max-w-[82%]">
        <div className="rounded-2xl rounded-bl-md border border-line/80 bg-white px-4 py-3 text-sm leading-relaxed text-neutral-800 shadow-soft">
          <p className="whitespace-pre-wrap break-words">{message.message}</p>
        </div>
        <p className="mt-1.5 pl-1 text-[11px] text-neutral-400">
          SmartTrack AI · {formatTime(message.created_at)}
        </p>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex items-start gap-3" role="status" aria-label="SmartTrack AI sedang menyusun jawaban">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-ink shadow-sm ring-1 ring-black/5">
        <Bot className="size-[18px]" aria-hidden="true" />
      </div>
      <div className="rounded-2xl rounded-bl-md border border-line/80 bg-white px-4 py-3.5 shadow-soft">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="size-1.5 animate-typing rounded-full bg-neutral-500"
              style={{ animationDelay: `${dot * 0.16}s` }}
            />
          ))}
          <span className="ml-1.5 text-xs text-neutral-500">Menyusun jawaban dari data pengiriman…</span>
        </div>
      </div>
    </div>
  );
}

export function ChatClient({
  initialMessages,
  shipments,
  initialShipmentId,
  geminiConfigured,
}: {
  initialMessages: ChatViewMessage[];
  shipments: ChatShipmentOption[];
  initialShipmentId?: string;
  geminiConfigured: boolean;
}) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatViewMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contextShipmentId, setContextShipmentId] = useState(initialShipmentId ?? "");
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const messagesContainerRef = useAutoScroll<HTMLDivElement>(`${messages.length}:${sending}`);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const demoTracking = shipments[0]?.tracking_number;
  const suggestions = [
    demoTracking
      ? `Di mana posisi paket saya ${demoTracking} saat ini?`
      : "Bagaimana cara melacak paket saya?",
    demoTracking
      ? `Kapan estimasi paket ${demoTracking} tiba?`
      : "Informasi apa yang bisa saya tanyakan tentang paket?",
    "Paket saya mengalami keterlambatan, apa yang harus dilakukan?",
    "Bagaimana cara mengajukan keluhan pengiriman?",
  ];

  const selectedShipment = shipments.find((item) => item.id === contextShipmentId) ?? null;
  const canSend = geminiConfigured && !sending;

  const fillInput = (text: string) => {
    if (!geminiConfigured) return;
    setInput(text);
    setError(null);
    textareaRef.current?.focus();
  };

  const handleSend = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;

    if (!geminiConfigured) {
      setError(
        "SmartTrack AI belum dikonfigurasi. Lengkapi GEMINI_API_KEY di server sebelum mengirim pesan.",
      );
      return;
    }
    if (text.length > MAX_CHAT_MESSAGE_LENGTH) {
      setError(`Pesan terlalu panjang. Maksimal ${MAX_CHAT_MESSAGE_LENGTH} karakter.`);
      return;
    }

    setInput("");
    setError(null);

    const tempId = `temp-${crypto.randomUUID()}`;
    const optimisticMessage: ChatViewMessage = {
      id: tempId,
      shipment_id: contextShipmentId || null,
      sender: "user",
      message: text,
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, optimisticMessage]);
    setSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          shipment_id: contextShipmentId || null,
        }),
      });

      const data = (await response.json().catch(() => null)) as ChatResponse | null;

      if (!response.ok) {
        // Bila server sudah menyimpan pesan pengguna sebelum AI gagal, sinkronkan ID-nya.
        if (data?.userMessage) {
          setMessages((current) =>
            current.map((item) => (item.id === tempId ? (data.userMessage as ChatViewMessage) : item)),
          );
        } else {
          // Pesan tidak sempat tersimpan: tarik kembali bubble optimistis dan
          // kembalikan teks ke input agar pengguna dapat mencoba lagi.
          setMessages((current) => current.filter((item) => item.id !== tempId));
          setInput((current) => current || text);
        }
        setError(data?.error ?? "SmartTrack AI gagal menjawab. Silakan coba lagi.");
        return;
      }

      setMessages((current) => {
        const next = current.filter((item) => item.id !== tempId);
        next.push(data?.userMessage ?? optimisticMessage);
        if (data?.assistantMessage) {
          next.push(data.assistantMessage);
        } else if (data?.reply) {
          next.push({
            id: `local-${crypto.randomUUID()}`,
            shipment_id: contextShipmentId || null,
            sender: "assistant",
            message: data.reply,
            created_at: new Date().toISOString(),
          });
        }
        return next;
      });
    } catch {
      setError(
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda, lalu kirim ulang pertanyaan.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const response = await fetch("/api/chat", { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        toast({
          title: "Gagal menghapus riwayat",
          description: data?.error ?? "Silakan coba lagi.",
          variant: "error",
        });
        return;
      }
      setMessages([]);
      setError(null);
      setConfirmClear(false);
      toast({ title: "Riwayat percakapan dihapus", variant: "success" });
    } catch {
      toast({
        title: "Gagal menghapus riwayat",
        description: "Tidak dapat terhubung ke server.",
        variant: "error",
      });
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-card">
        <div className="grid xl:grid-cols-[minmax(0,1fr)_320px]">
          {/* Panel percakapan */}
          <section className="flex h-[calc(100dvh-250px)] min-h-[560px] max-h-[840px] flex-col">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line/70 bg-white px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-ink">
                  <Bot className="size-5" aria-hidden="true" />
                  <span
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-white",
                      geminiConfigured ? "bg-emerald-500" : "bg-neutral-400",
                    )}
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold tracking-tight text-ink">
                    SmartTrack AI Assistant
                  </h2>
                  <p className="truncate text-xs text-neutral-500">
                    {geminiConfigured
                      ? selectedShipment
                        ? `Konteks: ${selectedShipment.tracking_number}`
                        : "Terhubung ke data pengiriman Anda"
                      : "Menunggu konfigurasi Gemini API"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={messages.length === 0 || sending || clearing}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-neutral-500 transition hover:bg-red-50 hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:pointer-events-none disabled:opacity-40"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Hapus riwayat</span>
              </button>
            </header>

            {!geminiConfigured ? (
              <div className="mx-4 mt-4 flex shrink-0 items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 sm:mx-5">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                <p>
                  <span className="font-bold">SmartTrack AI belum aktif.</span>{" "}
                  <code className="rounded bg-black/5 px-1 py-0.5">GEMINI_API_KEY</code> belum diisi di server.
                  Riwayat percakapan tetap dapat dilihat, tetapi pertanyaan baru belum bisa diproses.
                </p>
              </div>
            ) : null}

            <div
              ref={messagesContainerRef}
              className="scrollbar-thin flex-1 overflow-y-auto bg-canvas/50 px-4 py-5 sm:px-6"
            >
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-4 text-center">
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-brand-yellow text-ink shadow-sm ring-1 ring-black/5">
                    <Sparkles className="size-7" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-xl font-extrabold tracking-tight text-ink">
                    Halo, ada yang bisa dibantu?
                  </h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                    Tanyakan status paket, estimasi kedatangan, riwayat perjalanan, atau kendala pengiriman.
                    Sertakan nomor resi (contoh: DHL123456789) agar jawaban lebih spesifik.
                  </p>

                  <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => fillInput(suggestion)}
                        disabled={!geminiConfigured}
                        className="rounded-xl border border-line bg-white px-3.5 py-3 text-left text-[13px] font-medium leading-snug text-neutral-700 shadow-soft transition hover:border-brand-red/30 hover:text-ink hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                  <p className="mt-4 text-[11px] text-neutral-400">
                    Klik salah satu pertanyaan untuk mengisinya, lalu tekan Kirim.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                  {sending ? <TypingBubble /> : null}
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-line/70 bg-white p-3 sm:p-4">
              {error ? (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-900"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brand-red" aria-hidden="true" />
                  <p>{error}</p>
                </div>
              ) : null}

              {messages.length > 0 ? (
                <div className="scrollbar-thin mb-3 flex gap-2 overflow-x-auto pb-1">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => fillInput(suggestion)}
                      disabled={!canSend}
                      className="shrink-0 rounded-full border border-line bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:border-neutral-300 hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="mb-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                <label
                  htmlFor="chat-context"
                  className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500"
                >
                  <Package className="size-3.5" aria-hidden="true" />
                  Konteks paket
                </label>
                <select
                  id="chat-context"
                  value={contextShipmentId}
                  onChange={(event) => setContextShipmentId(event.target.value)}
                  disabled={sending}
                  className="h-9 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink outline-none transition focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60 sm:max-w-sm"
                >
                  <option value="">Otomatis — deteksi dari pesan</option>
                  {shipments.map((shipment) => (
                    <option key={shipment.id} value={shipment.id}>
                      {shipment.tracking_number} · {shipment.origin} → {shipment.destination}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2">
                <div className="relative min-w-0 flex-1">
                  <label htmlFor="chat-input" className="sr-only">
                    Tulis pertanyaan untuk SmartTrack AI
                  </label>
                  <textarea
                    id="chat-input"
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(event) => {
                      setInput(event.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={handleKeyDown}
                    maxLength={MAX_CHAT_MESSAGE_LENGTH}
                    disabled={sending}
                    placeholder={
                      geminiConfigured
                        ? "Tulis pertanyaan… (Enter untuk kirim, Shift+Enter baris baru)"
                        : "SmartTrack AI belum dikonfigurasi"
                    }
                    className="scrollbar-thin block max-h-32 min-h-[46px] w-full resize-none rounded-xl border border-line bg-white px-3.5 py-3 pr-16 text-sm leading-relaxed text-ink shadow-soft outline-none transition placeholder:text-neutral-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 disabled:bg-neutral-50"
                  />
                  <span className="pointer-events-none absolute bottom-3 right-3.5 text-[10px] tabular-nums text-neutral-400">
                    {input.length}/{MAX_CHAT_MESSAGE_LENGTH}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="dark"
                  size="lg"
                  onClick={() => void handleSend()}
                  loading={sending}
                  disabled={!canSend || input.trim().length === 0}
                  className="h-[46px] shrink-0 px-4 sm:px-5"
                >
                  {!sending ? <Send className="size-4" aria-hidden="true" /> : null}
                  <span className="hidden sm:inline">{sending ? "Mengirim…" : "Kirim"}</span>
                  <span className="sr-only sm:hidden">Kirim pesan</span>
                </Button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
                Jawaban AI dapat keliru. Informasi penting selalu merujuk pada halaman tracking dan data
                pengiriman resmi di dashboard Anda.
              </p>
            </div>
          </section>

          {/* Panel samping (desktop) */}
          <aside className="hidden min-h-0 flex-col overflow-y-auto border-l border-line/70 bg-neutral-50/60 p-5 scrollbar-thin xl:flex">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold tracking-tight text-ink">Paket Anda</h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-500 ring-1 ring-line">
                {shipments.length}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              Pilih paket untuk dijadikan konteks pertanyaan berikutnya.
            </p>

            {shipments.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-line bg-white/60 p-4 text-xs leading-relaxed text-neutral-500">
                Belum ada paket yang terdaftar di akun Anda. Anda tetap bisa bertanya tentang nomor resi apa pun
                dengan menyebutkannya di pesan.
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {shipments.slice(0, 6).map((shipment) => {
                  const active = shipment.id === contextShipmentId;
                  return (
                    <button
                      key={shipment.id}
                      type="button"
                      onClick={() => {
                        setContextShipmentId(active ? "" : shipment.id);
                        textareaRef.current?.focus();
                      }}
                      className={cn(
                        "block w-full rounded-xl border bg-white p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30",
                        active
                          ? "border-brand-red/40 ring-2 ring-brand-red/10"
                          : "border-line hover:border-neutral-300 hover:shadow-soft",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-extrabold tracking-tight text-ink">
                          {shipment.tracking_number}
                        </span>
                        <ShipmentStatusBadge status={shipment.status} className="px-2 py-0.5 text-[10px]" />
                      </div>
                      <p className="mt-1.5 text-[11px] text-neutral-500">
                        {shipment.origin} → {shipment.destination}
                      </p>
                      {active ? (
                        <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-red">
                          Konteks aktif
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="my-5 h-px bg-line" aria-hidden="true" />

            <h3 className="text-sm font-extrabold tracking-tight text-ink">Cara kerja AI</h3>
            <ul className="mt-3 space-y-3">
              {[
                {
                  icon: Database,
                  title: "Data dari database",
                  description: "Backend mengambil data pengiriman yang boleh Anda akses dari Supabase.",
                },
                {
                  icon: ShieldCheck,
                  title: "Tidak mengarang",
                  description: "Gemini hanya menyusun jawaban dari data tersebut, bukan menebak lokasi atau estimasi.",
                },
                {
                  icon: ClipboardList,
                  title: "Bisa ditindaklanjuti",
                  description: "Bila ada kendala, AI akan menyarankan Anda membuat keluhan di dashboard.",
                },
              ].map((item) => (
                <li key={item.title} className="flex gap-2.5">
                  <item.icon className="mt-0.5 size-4 shrink-0 text-brand-red" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">{item.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="mt-auto pt-6 text-[11px] leading-relaxed text-neutral-400">
              Prototype akademik. Riwayat percakapan disimpan di tabel{" "}
              <code className="rounded bg-neutral-200/70 px-1 py-0.5">chat_messages</code> dan hanya dapat diakses
              oleh akun Anda.
            </p>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Hapus seluruh riwayat percakapan?"
        description="Semua pesan Anda dan jawaban SmartTrack AI akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus riwayat"
        loading={clearing}
        onConfirm={() => void handleClear()}
        onCancel={() => setConfirmClear(false)}
      />
    </>
  );
}
