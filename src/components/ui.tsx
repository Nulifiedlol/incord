import type { ReactNode } from "react";

export function PageShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}

export function Notice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="mb-4 rounded border border-current/20 px-3 py-2 text-sm">
      {message}
    </p>
  );
}

export const inputClass =
  "w-full rounded border border-current/30 bg-transparent px-3 py-2 text-base";

export const buttonClass =
  "rounded bg-foreground px-4 py-2 font-medium text-background hover:opacity-90";

export const linkClass = "underline underline-offset-4";
