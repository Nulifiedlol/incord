import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import {
  emailOtpTypeSchema,
  safeNextPath,
  tokenHashSchema,
} from "@/lib/auth/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Email links point here with a token_hash (see supabase/templates/). The token is
// exchanged on the server, so the session cookie is set by this app and never
// passes through a URL fragment.
export async function GET(request: NextRequest): Promise<never> {
  const params = request.nextUrl.searchParams;
  const type = emailOtpTypeSchema.safeParse(params.get("type"));
  const tokenHash = tokenHashSchema.safeParse(params.get("token_hash"));
  const next = safeNextPath(params.get("next"));

  if (!type.success || !tokenHash.success) {
    redirect("/sign-in?message=link-invalid");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    type: type.data,
    token_hash: tokenHash.data,
  });
  if (error) {
    redirect(
      type.data === "recovery"
        ? "/forgot-password?message=link-invalid"
        : "/sign-in?message=link-invalid",
    );
  }
  redirect(next);
}
