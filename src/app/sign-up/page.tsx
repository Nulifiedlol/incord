import { connection } from "next/server";
import Link from "next/link";

import { signUpAction } from "@/lib/auth/actions";
import { messageFor } from "@/lib/auth/messages";
import { Notice, PageShell, buttonClass, inputClass, linkClass } from "@/components/ui";

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string | string[] }>;
}) {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const params = await searchParams;
  return (
    <PageShell title="Create account">
      <Notice message={messageFor(params.message)} />
      <form action={signUpAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Username
          <input className={inputClass} name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]{3,32}" />
          <span className="text-xs opacity-70">3-32 letters, digits, or underscores. Stored in lowercase.</span>
        </label>
        <label className="flex flex-col gap-1">
          Email
          <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} />
          <span className="text-xs opacity-70">Used only for sign-in and account recovery.</span>
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input className={inputClass} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
          <span className="text-xs opacity-70">At least 12 characters, with letters and digits.</span>
        </label>
        <button className={buttonClass} type="submit">Create account</button>
      </form>
      <p className="mt-6 text-sm">
        Already have an account? <Link href="/sign-in" className={linkClass}>Sign in</Link>
      </p>
    </PageShell>
  );
}
