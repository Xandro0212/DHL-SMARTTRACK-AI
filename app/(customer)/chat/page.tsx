import type { Metadata } from "next";
import { ChatClient, type ChatShipmentOption, type ChatViewMessage } from "@/components/chat/ChatClient";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireCustomer } from "@/lib/auth";
import type { ChatSender } from "@/lib/constants";
import { isGeminiConfigured } from "@/lib/env";
import { getSearchParam } from "@/lib/api";
import { isUuid } from "@/lib/utils";

export const metadata: Metadata = {
  title: "SmartTrack AI Assistant",
  description:
    "Tanyakan kondisi paket Anda kepada SmartTrack AI Assistant yang menjawab berdasarkan data pengiriman di database.",
};

interface MessageRow {
  id: string;
  shipment_id: string | null;
  sender: ChatSender;
  message: string;
  created_at: string;
}

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ shipment?: string }>;
}) {
  const { user, supabase } = await requireCustomer("/chat");
  const params = await searchParams;
  const requestedShipment = getSearchParam(params.shipment);

  const [shipmentsResult, messagesResult] = await Promise.all([
    supabase
      .from("shipments")
      .select("id, tracking_number, origin, destination, status")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("chat_messages")
      .select("id, shipment_id, sender, message, created_at")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (shipmentsResult.error || messagesResult.error) {
    console.error("Chat page query error:", shipmentsResult.error ?? messagesResult.error);
    throw new Error("Data percakapan tidak dapat dimuat dari database.");
  }

  const shipments = (shipmentsResult.data ?? []) as ChatShipmentOption[];
  const messages = ((messagesResult.data ?? []) as MessageRow[]).slice().reverse() as ChatViewMessage[];
  const initialShipmentId =
    isUuid(requestedShipment) && shipments.some((item) => item.id === requestedShipment)
      ? requestedShipment
      : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI Assistant"
        title="SmartTrack AI Assistant"
        description="Tanyakan kondisi paket dengan bahasa sehari-hari. Jawaban disusun dari data pengiriman di database, bukan karangan AI."
      />
      <ChatClient
        initialMessages={messages}
        shipments={shipments}
        initialShipmentId={initialShipmentId}
        geminiConfigured={isGeminiConfigured()}
      />
    </div>
  );
}
