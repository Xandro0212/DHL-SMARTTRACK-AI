import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/constants";
import { getAuthenticatedUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types";

export function apiError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

type ApiAuthResult =
  | { ok: true; supabase: SupabaseClient; user: SessionUser }
  | { ok: false; response: NextResponse };

/**
 * Guard untuk API route: memastikan Supabase terkonfigurasi, user terautentikasi,
 * dan (bila diminta) memiliki role yang diizinkan.
 */
export async function requireApiAuth(roles?: readonly UserRole[]): Promise<ApiAuthResult> {
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return {
      ok: false,
      response: apiError(
        "Supabase belum dikonfigurasi di server. Lengkapi environment variables terlebih dahulu.",
        503,
        { code: "CONFIG_MISSING" },
      ),
    };
  }

  let user: SessionUser | null = null;
  try {
    user = await getAuthenticatedUser(supabase);
  } catch {
    return {
      ok: false,
      response: apiError("Tidak dapat memverifikasi sesi. Silakan coba lagi.", 503),
    };
  }

  if (!user) {
    return {
      ok: false,
      response: apiError("Anda harus login untuk mengakses fitur ini.", 401, {
        code: "UNAUTHENTICATED",
      }),
    };
  }

  if (roles && !roles.includes(user.role)) {
    return {
      ok: false,
      response: apiError("Anda tidak memiliki akses ke fitur ini.", 403, {
        code: "FORBIDDEN",
      }),
    };
  }

  return { ok: true, supabase, user };
}

/** Membaca body JSON tanpa melempar error bila formatnya salah. */
export async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function isUniqueViolation(error: { code?: string } | null | undefined): boolean {
  return error?.code === "23505";
}

export function isForeignKeyViolation(error: { code?: string } | null | undefined): boolean {
  return error?.code === "23503";
}

/** Mengubah nilai query string menjadi nomor halaman yang aman (>= 1). */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function getSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
