import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getTrackingByNumber } from "@/lib/tracking";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(
  _request: Request,
  context: { params: Promise<{ trackingNumber: string }> },
) {
  try {
    const { trackingNumber } = await context.params;
    let decoded: string;
    try {
      decoded = decodeURIComponent(trackingNumber);
    } catch {
      decoded = trackingNumber;
    }

    const viewer = await getCurrentUser();
    const lookup = await getTrackingByNumber(decoded, viewer);

    if (!lookup.ok) {
      const status =
        lookup.reason === "invalid"
          ? 400
          : lookup.reason === "not_found"
            ? 404
            : lookup.reason === "config"
              ? 503
              : 500;
      return NextResponse.json(
        { error: lookup.message, code: lookup.reason.toUpperCase() },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    // shipment_id hanya boleh diketahui pemilik/admin; jangan pernah dikirim ke publik.
    const { shipment_id: _internalId, ...publicData } = lookup.data;
    void _internalId;

    return NextResponse.json({ data: publicData }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("GET /api/tracking error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server.", code: "INTERNAL_ERROR" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
