import { NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/api";

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Cegah CSV formula injection saat dibuka di spreadsheet.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function jakartaDateStamp(): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

export async function GET(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const type = new URL(request.url).searchParams.get("type") === "complaints" ? "complaints" : "shipments";

  try {
    let csv = "";
    let filename = "";

    if (type === "shipments") {
      const { data, error } = await auth.supabase
        .from("shipments")
        .select(
          "tracking_number, status, origin, destination, sender_name, receiver_name, estimated_delivery, created_at, updated_at, profiles(full_name, email)",
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Export shipments error:", error.message);
        return apiError("Data pengiriman tidak dapat diekspor.", 500);
      }

      const rows = (data ?? []) as unknown as {
        tracking_number: string;
        status: string;
        origin: string;
        destination: string;
        sender_name: string;
        receiver_name: string;
        estimated_delivery: string | null;
        created_at: string;
        updated_at: string;
        profiles: { full_name: string; email: string } | null;
      }[];

      csv = toCsv(
        [
          "tracking_number",
          "status",
          "origin",
          "destination",
          "sender_name",
          "receiver_name",
          "estimated_delivery",
          "customer_name",
          "customer_email",
          "created_at",
          "updated_at",
        ],
        rows.map((row) => [
          row.tracking_number,
          row.status,
          row.origin,
          row.destination,
          row.sender_name,
          row.receiver_name,
          row.estimated_delivery ?? "",
          row.profiles?.full_name ?? "",
          row.profiles?.email ?? "",
          row.created_at,
          row.updated_at,
        ]),
      );
      filename = `dhl-smarttrack-shipments-${jakartaDateStamp()}.csv`;
    } else {
      const { data, error } = await auth.supabase
        .from("complaints")
        .select(
          "category, status, description, admin_response, created_at, updated_at, shipments(tracking_number), profiles(full_name, email)",
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Export complaints error:", error.message);
        return apiError("Data keluhan tidak dapat diekspor.", 500);
      }

      const rows = (data ?? []) as unknown as {
        category: string;
        status: string;
        description: string;
        admin_response: string | null;
        created_at: string;
        updated_at: string;
        shipments: { tracking_number: string } | null;
        profiles: { full_name: string; email: string } | null;
      }[];

      csv = toCsv(
        [
          "tracking_number",
          "customer_name",
          "customer_email",
          "category",
          "status",
          "description",
          "admin_response",
          "created_at",
          "updated_at",
        ],
        rows.map((row) => [
          row.shipments?.tracking_number ?? "",
          row.profiles?.full_name ?? "",
          row.profiles?.email ?? "",
          row.category,
          row.status,
          row.description,
          row.admin_response ?? "",
          row.created_at,
          row.updated_at,
        ]),
      );
      filename = `dhl-smarttrack-complaints-${jakartaDateStamp()}.csv`;
    }

    // BOM UTF-8 agar karakter Indonesia tampil benar di Microsoft Excel.
    return new NextResponse(`\uFEFF${csv}\r\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export report exception:", error);
    return apiError("Laporan gagal dibuat. Silakan coba lagi.", 500);
  }
}
