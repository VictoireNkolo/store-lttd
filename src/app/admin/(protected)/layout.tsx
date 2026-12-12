import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";
import { AdminShell } from "@/modules/identity/adapters/ui/admin-shell";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = {
  title: { default: getMessages().admin.metaTitle, template: "%s · Admin LTDD" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requireAdminActor();
  return <AdminShell actor={actor}>{children}</AdminShell>;
}
