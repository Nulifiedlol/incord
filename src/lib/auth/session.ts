import "server-only";

import { redirect } from "next/navigation";
import { z } from "zod";

import { profileRowSchema, sessionRowsSchema } from "@/lib/auth/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface CurrentUser {
  id: string;
  sessionId: string | null;
}

// Validates the JWT signature with Supabase Auth. getUser() would also work but
// makes a network call each time, so getClaims() is used here.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const subject = z.uuid().safeParse(data.claims.sub);
  if (!subject.success) return null;

  const session = z.string().uuid().safeParse(data.claims.session_id);
  return {
    id: subject.data,
    sessionId: session.success ? session.data : null,
  };
}

export async function requireCurrentUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?message=not-signed-in");
  return user;
}

export async function getOwnProfile(userId: string) {
  const supabase = await createSupabaseServerClient();
  // RLS limits this to the signed-in user's row. The userId filter is only a
  // readability aid.
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load profile.");
  if (data === null) return null;
  return profileRowSchema.parse(data);
}

export async function listOwnSessions() {
  const supabase = await createSupabaseServerClient();
  // list_my_sessions() is a narrow SECURITY DEFINER function that filters on auth.uid()
  // and does not return IP addresses.
  const { data, error } = await supabase.rpc("list_my_sessions");
  if (error) throw new Error("Could not load sessions.");
  return sessionRowsSchema.parse(data);
}
