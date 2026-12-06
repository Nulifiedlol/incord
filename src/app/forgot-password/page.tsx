import { connection } from "next/server";
import { requestPasswordResetAction } from "@/lib/auth/actions";
import { messageFor } from "@/lib/auth/messages";
import { Notice, PageShell, buttonClass, inputClass } from "@/components/ui";

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string | string[] }>;
}) {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const params = await searchParams;
  return (
    <PageShell title="Reset password">
      <Notice message={messageFor(params.message)} />
      <form action={requestPasswordResetAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Email
          <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <button className={buttonClass} type="submit">Send reset link</button>
      </form>
    </PageShell>
  );
}
