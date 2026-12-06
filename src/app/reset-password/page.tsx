import { connection } from "next/server";
import { redirect } from "next/navigation";

import { updatePasswordAction } from "@/lib/auth/actions";
import { messageFor } from "@/lib/auth/messages";
import { getCurrentUser } from "@/lib/auth/session";
import { Notice, PageShell, buttonClass, inputClass } from "@/components/ui";

// Reached only through the recovery link, which /auth/confirm turns into a session.
// Without that session, send the user back to request a new link.
// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string | string[] }>;
}) {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/forgot-password?message=link-invalid");
  const params = await searchParams;
  return (
    <PageShell title="Choose a new password">
      <Notice message={messageFor(params.message)} />
      <form action={updatePasswordAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          New password
          <input className={inputClass} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
          <span className="text-xs opacity-70">At least 12 characters, with letters and digits.</span>
        </label>
        <button className={buttonClass} type="submit">Update password</button>
      </form>
    </PageShell>
  );
}
