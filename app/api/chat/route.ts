import { apiError, apiSuccess, readJsonBody, requireApiAuth } from "@/lib/api";
import { buildChatContext } from "@/lib/chat-context";
import {
  CHAT_RATE_LIMIT_MAX,
  CHAT_RATE_LIMIT_WINDOW_MS,
  type ChatSender,
} from "@/lib/constants";
import { isGeminiConfigured } from "@/lib/env";
import { generateAssistantReply } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { chatRequestSchema, fieldErrors, firstIssueMessage } from "@/lib/validations";

// Beri waktu cukup untuk panggilan Gemini di Vercel (detik).
export const maxDuration = 60;

interface ChatMessageRow {
  id: string;
  customer_id: string;
  shipment_id: string | null;
  sender: ChatSender;
  message: string;
  created_at: string;
}

export async function GET(request: Request) {
  const auth = await requireApiAuth(["customer"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const requestedLimit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 100)
    : 50;

  try {
    const { data, error } = await auth.supabase
      .from("chat_messages")
      .select("id, customer_id, shipment_id, sender, message, created_at")
      .eq("customer_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("GET /api/chat error:", error.message);
      return apiError("Riwayat percakapan tidak dapat diambil.", 500);
    }

    return apiSuccess({ data: ((data ?? []) as ChatMessageRow[]).slice().reverse() });
  } catch (error) {
    console.error("GET /api/chat exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["customer"]);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssueMessage(parsed.error, "Pesan tidak valid."), 422, {
      fieldErrors: fieldErrors(parsed.error),
    });
  }

  if (!isGeminiConfigured()) {
    return apiError(
      "SmartTrack AI belum dikonfigurasi di server. Isi GEMINI_API_KEY pada environment variables lalu jalankan ulang aplikasi.",
      503,
      { code: "AI_NOT_CONFIGURED" },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return apiError(
      "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server. Fitur AI membutuhkannya untuk mengambil data tracking publik dan menyimpan jawaban.",
      503,
      { code: "CONFIG_MISSING" },
    );
  }

  const rateLimit = checkRateLimit(
    `chat:${auth.user.id}`,
    CHAT_RATE_LIMIT_MAX,
    CHAT_RATE_LIMIT_WINDOW_MS,
  );
  if (!rateLimit.allowed) {
    const response = apiError(
      `Terlalu banyak pesan dalam waktu singkat. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
      429,
      { code: "RATE_LIMITED", retryAfterSeconds: rateLimit.retryAfterSeconds },
    );
    response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    return response;
  }

  const { message, shipment_id } = parsed.data;

  try {
    const context = await buildChatContext({
      supabase: auth.supabase,
      admin,
      user: auth.user,
      message,
      shipmentId: shipment_id ?? null,
    });

    if (!context.ok) {
      return apiError(
        context.message,
        context.reason === "shipment_not_accessible" ? 404 : 500,
        { code: context.reason.toUpperCase() },
      );
    }

    // Simpan pesan pengguna terlebih dahulu (session pengguna, RLS berlaku).
    const { data: insertedUserMessage, error: userInsertError } = await auth.supabase
      .from("chat_messages")
      .insert({
        customer_id: auth.user.id,
        shipment_id: context.primaryShipmentId,
        sender: "user",
        message,
      })
      .select("id, customer_id, shipment_id, sender, message, created_at")
      .single();

    if (userInsertError || !insertedUserMessage) {
      console.error("Chat user message insert error:", userInsertError?.message);
      return apiError("Pesan Anda gagal disimpan. Silakan coba lagi.", 500);
    }

    const userMessage = insertedUserMessage as ChatMessageRow;

    const aiResult = await generateAssistantReply({
      dataContext: context.contextText,
      history: context.history,
      question: message,
    });

    if (!aiResult.ok) {
      return apiError(aiResult.message, aiResult.reason === "config" ? 503 : 502, {
        code: `AI_${aiResult.reason.toUpperCase()}`,
        userMessage,
      });
    }

    // Batasi panjang jawaban agar selalu muat di constraint tabel chat_messages.
    const assistantText = aiResult.text.slice(0, 8000);

    // Jawaban assistant disimpan via service role setelah user terautentikasi.
    const { data: insertedAssistant, error: assistantInsertError } = await admin
      .from("chat_messages")
      .insert({
        customer_id: auth.user.id,
        shipment_id: context.primaryShipmentId,
        sender: "assistant",
        message: assistantText,
      })
      .select("id, customer_id, shipment_id, sender, message, created_at")
      .single();

    if (assistantInsertError) {
      console.error("Chat assistant message insert error:", assistantInsertError.message);
    }

    const assistantMessage: ChatMessageRow =
      (insertedAssistant as ChatMessageRow | null) ?? {
        id: crypto.randomUUID(),
        customer_id: auth.user.id,
        shipment_id: context.primaryShipmentId,
        sender: "assistant",
        message: assistantText,
        created_at: new Date().toISOString(),
      };

    return apiSuccess(
      {
        message: "Jawaban AI berhasil dibuat.",
        reply: assistantText,
        userMessage,
        assistantMessage,
        model: aiResult.model,
        context: {
          trackingNumbers: context.trackingNumbers,
          resolvedShipments: context.resolvedShipmentIds.length,
        },
        persisted: !assistantInsertError,
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/chat exception:", error);
    return apiError("Terjadi kesalahan pada server saat memproses pesan Anda.", 500);
  }
}

export async function DELETE() {
  const auth = await requireApiAuth(["customer"]);
  if (!auth.ok) return auth.response;

  try {
    const { data, error } = await auth.supabase
      .from("chat_messages")
      .delete()
      .eq("customer_id", auth.user.id)
      .select("id");

    if (error) {
      console.error("DELETE /api/chat error:", error.message);
      return apiError("Riwayat percakapan gagal dihapus. Silakan coba lagi.", 500);
    }

    return apiSuccess({
      message: "Riwayat percakapan berhasil dihapus.",
      deleted: data?.length ?? 0,
    });
  } catch (error) {
    console.error("DELETE /api/chat exception:", error);
    return apiError("Terjadi kesalahan pada server.", 500);
  }
}
