import { connection, type NextRequest, NextResponse } from "next/server";

import { buildContentSecurityPolicy, staticSecurityHeaders } from "@/lib/security/csp";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { refreshSession } from "@/lib/supabase/refresh-session";

// Routes that require a signed-in user, and where to send anyone without a session.
// The pages also check for a session, so these redirects are a convenience, not the
// access control. RLS is the real boundary.
const PROTECTED_ROUTES = [
  { prefix: "/account", redirect: "/sign-in" },
  { prefix: "/reset-password", redirect: "/forgot-password?message=link-invalid" },
] as const;

function unauthenticatedRedirectFor(pathname: string, requestUrl: string): URL | null {
  const route = PROTECTED_ROUTES.find(
    (candidate) => pathname === candidate.prefix || pathname.startsWith(`${candidate.prefix}/`),
  );
  if (!route) return null;
  const target = new URL(route.redirect, requestUrl);
  if (route.redirect === "/sign-in") target.searchParams.set("next", pathname);
  return target;
}

export async function proxy(request: NextRequest) {
  await connection();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const supabaseOrigin = new URL(getSupabaseEnv().url).origin;
  const csp = buildContentSecurityPolicy({ nonce, isDev, supabaseOrigin });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const { response: refreshed, userId } = await refreshSession(request, requestHeaders);
  let response = refreshed;

  const redirectTarget =
    userId === null ? unauthenticatedRedirectFor(request.nextUrl.pathname, request.url) : null;
  if (redirectTarget) {
    response = NextResponse.redirect(redirectTarget);
    // Keep any cookie cleanup done during the refresh attempt.
    for (const cookie of refreshed.cookies.getAll()) {
      response.cookies.set(cookie);
    }
  }

  response.headers.set("Content-Security-Policy", csp);
  for (const [name, value] of Object.entries(staticSecurityHeaders)) {
    response.headers.set(name, value);
  }
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000");
  }
  // Responses can carry session cookies and per-user content. Do not cache them
  // in shared caches.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
