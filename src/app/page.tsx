import { connection } from "next/server";
import Link from "next/link";

import { getCurrentUser } from "@/lib/auth/session";
import { linkClass } from "@/components/ui";

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function HomePage() {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const user = await getCurrentUser();
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
      <h1 className="mb-4 text-2xl font-semibold">Incord</h1>
      <p className="mb-6">Early development build. Accounts only; messaging is not built yet.</p>
      {user ? (
        <Link href="/account" className={linkClass}>
          Go to your account
        </Link>
      ) : (
        <p className="flex gap-4">
          <Link href="/sign-in" className={linkClass}>Sign in</Link>
          <Link href="/sign-up" className={linkClass}>Create account</Link>
        </p>
      )}
    </main>
  );
}
