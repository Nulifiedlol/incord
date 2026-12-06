import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { sessionCookieOptions } from "@/lib/supabase/cookies";
import { getSupabaseEnv } from "@/lib/supabase/env";

export interface RefreshedSession {
  response: NextResponse;
  userId: string | null;
}

// Validates the session token with Supabase Auth, refreshes it when expired, and
// writes any new cookies to the response. getClaims() checks the JWT signature
// against the project's published keys, so a tampered cookie is rejected.
export async function refreshSession(
  request: NextRequest,
  requestHeaders: Headers,
): Promise<RefreshedSession> {
  const env = getSupabaseEnv();
  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request: { headers: requestHeaders } });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const subject = data?.claims.sub;
  return { response, userId: typeof subject === "string" ? subject : null };
}
