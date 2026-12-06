import type { Metadata } from "next";
import type { ReactNode } from "react";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "Incord",
  description: "Privacy-first chat. Early development build.",
  robots: { index: false, follow: false },
};

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Opt into dynamic rendering so the per-request CSP nonce from proxy.ts is applied.
  await connection();
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
