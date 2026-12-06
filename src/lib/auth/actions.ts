"use server";

import "server-only";

import { redirect } from "next/navigation";

import {
  displayNameSchema,
  emailSchema,
  existingPasswordSchema,
  newPasswordSchema,
  safeNextPath,
  usernameSchema,
} from "@/lib/auth/schemas";
import { requireCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Server Actions are public POST endpoints. Each one re-validates its input and checks
// the session itself, and does not rely on the page or the proxy having checked first.

function readField(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

function go(path: string, message?: string): never {
  const url = message ? `${path}?message=${encodeURIComponent(message)}` : path;
  redirect(url);
}

export async function signUpAction(formData: FormData): Promise<void> {
  const email = emailSchema.safeParse(readField(formData, "email"));
  const username = usernameSchema.safeParse(readField(formData, "username"));
  const password = newPasswordSchema.safeParse(readField(formData, "password"));
  if (!email.success || !username.success || !password.success) {
    go("/sign-up", "invalid-input");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: { data: { username: username.data } },
  });
  // With confirmations on, Supabase returns the same response for a new and an
  // existing email. The error only covers failures such as a taken username, which
  // the trigger reports. Use a generic message so this page does not reveal accounts.
  if (error) go("/sign-up", "signup-failed");
  go("/sign-up", "check-email");
}

export async function signInAction(formData: FormData): Promise<void> {
  const email = emailSchema.safeParse(readField(formData, "email"));
  const password = existingPasswordSchema.safeParse(readField(formData, "password"));
  const next = safeNextPath(readField(formData, "next"));
  if (!email.success || !password.success) go("/sign-in", "invalid-input");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) go("/sign-in", "credentials");
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}

export async function signOutOtherSessionsAction(): Promise<void> {
  await requireCurrentUser();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) go("/account", "update-failed");
  go("/account", "others-signed-out");
}

export async function requestPasswordResetAction(formData: FormData): Promise<void> {
  const email = emailSchema.safeParse(readField(formData, "email"));
  if (!email.success) go("/forgot-password", "invalid-input");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data);
  if (error) go("/forgot-password", "reset-failed");
  // Same response whether or not the email is registered, to avoid revealing accounts.
  go("/forgot-password", "reset-sent");
}

export async function updatePasswordAction(formData: FormData): Promise<void> {
  const password = newPasswordSchema.safeParse(readField(formData, "password"));
  const currentRaw = readField(formData, "current_password");
  const current = currentRaw ? existingPasswordSchema.safeParse(currentRaw) : null;
  if (!password.success || (current !== null && !current.success)) {
    go("/reset-password", "invalid-input");
  }

  const supabase = await createSupabaseServerClient();

  // Recovery-link sessions can set a new password without the current one. The
  // account page always sends current_password, and the server enforces it when
  // require_current_password is on.
  const { error } = await supabase.auth.updateUser({
    password: password.data,
    ...(current?.success ? { current_password: current.data } : {}),
  });
  if (error) go(current ? "/account" : "/reset-password", "update-failed");

  // A password change ends every other session, so an attacker holding an old session
  // cannot keep access.
  await supabase.auth.signOut({ scope: "others" });
  go("/account", "password-updated");
}

export async function updateDisplayNameAction(formData: FormData): Promise<void> {
  const displayName = displayNameSchema.safeParse(readField(formData, "display_name"));
  if (!displayName.success) go("/account", "invalid-input");

  const user = await requireCurrentUser();
  const supabase = await createSupabaseServerClient();
  // RLS and column grants limit this to the caller's own display_name.
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName.data })
    .eq("id", user.id);
  if (error) go("/account", "update-failed");
  go("/account", "profile-saved");
}
