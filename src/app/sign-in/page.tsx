import { connection } from "next/server";
import Link from "next/link";

import { signInAction } from "@/lib/auth/actions";
import { messageFor } from "@/lib/auth/messages";
import { safeNextPath } from "@/lib/auth/schemas";
import { Notice, PageShell, buttonClass, inputClass, linkClass } from "@/components/ui";

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string | string[]; next?: string | string[] }>;
}) {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  return (
    <PageShell title="Sign in">
      <Notice message={messageFor(params.message)} />
      <form action={signInAction} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1">
          Email
          <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input className={inputClass} name="password" type="password" autoComplete="current-password" required maxLength={72} />
        </label>
        <button className={buttonClass} type="submit">Sign in</button>
      </form>
      <p className="mt-6 flex flex-col gap-2 text-sm">
        <Link href="/forgot-password" className={linkClass}>Forgot your password?</Link>
        <Link href="/sign-up" className={linkClass}>Create an account</Link>
      </p>
    </PageShell>
  );
}
