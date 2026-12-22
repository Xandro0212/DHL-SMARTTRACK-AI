import { apiError, apiSuccess, requireApiAuth } from "@/lib/api";
import { getAdminAnalytics } from "@/lib/analytics";

export async function GET() {
  const auth = await requireApiAuth(["admin"]);
  if (!auth.ok) return auth.response;

  try {
    const analytics = await getAdminAnalytics(auth.supabase);
    return apiSuccess({ data: analytics });
  } catch (error) {
    console.error("GET /api/admin/analytics error:", error);
    return apiError("Statistik admin tidak dapat dihitung saat ini.", 500);
  }
}
