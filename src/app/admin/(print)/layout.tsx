import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Printable documents of the admin (A4), without the admin shell. Each page checks its own permission.
export default async function AdminPrintLayout({ children }: { children: ReactNode }) {
  await requireAdminActor();
  return <main className="mx-auto max-w-3xl bg-ltdd-blanc p-6 text-ltdd-noir print:max-w-none print:p-0">{children}</main>;
}
