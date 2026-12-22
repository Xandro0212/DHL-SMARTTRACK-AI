import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const CUSTOMER_PREFIXES = ["/dashboard", "/shipments", "/chat", "/complaints", "/profile"];

function isCustomerPath(pathname: string): boolean {
  return CUSTOMER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/**
 * Refresh session Supabase dan lakukan pemeriksaan akses optimistis di edge/proxy.
 * Otorisasi sebenarnya tetap dilakukan di layout Server Component, API route, dan RLS.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const config = getSupabasePublicConfig();
  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const redirectTo = (target: string) => {
    const redirectResponse = NextResponse.redirect(new URL(target, request.url));
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
    return redirectResponse;
  };

  const { pathname, search } = request.nextUrl;
  const needsUser = isAdminPath(pathname) || isCustomerPath(pathname);
  if (!needsUser) return response;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const next = encodeURIComponent(`${pathname}${search}`);
      return redirectTo(`/login?next=${next}`);
    }

    if (isCustomerPath(pathname)) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.role === "admin") return redirectTo("/admin");
    }

    if (isAdminPath(pathname)) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.role !== "admin") return redirectTo("/dashboard");
    }

    return response;
  } catch {
    // Gangguan jaringan sementara: biarkan layout/API yang menangani otorisasi.
    return response;
  }
}
