import type { Metadata } from "next";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().admin.dashboard.title };

// Dashboard cards arrive with their modules (backlog, lots 2 and 10).
export default async function DashboardPage() {
  const actor = await requireAdminPermission("dashboard", "read");
  const text = getMessages().admin.dashboard;

  return (
    <section className="flex flex-col gap-2">
      <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
      <p className="text-muted">{text.welcome.replace("{name}", actor.name)}</p>
    </section>
  );
}
