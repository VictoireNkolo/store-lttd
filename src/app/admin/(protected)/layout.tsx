import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { contact, orders, settings } from "@/composition-root";
import { requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";
import { AdminShell } from "@/modules/identity/adapters/ui/admin-shell";
import { can, isSuperAdminRole } from "@/modules/identity/application/permissions";
import { loadNotificationInbox } from "@/modules/notifications/adapters/in/next/notification-inbox";
import { NotificationBell } from "@/modules/notifications/adapters/ui/notification-bell";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = {
  title: { default: getMessages().admin.metaTitle, template: "%s · Admin LTDD" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requireAdminActor();
  const maintenance = await settings.reader.get("maintenance");
  const banner = getMessages().admin.settings.maintenanceBanner;
  // Counters of the top bar (lot 10): orders to confirm and contact messages to process.
  const [ordersToConfirm, messagesToProcess, inbox] = await Promise.all([
    can(actor.permissions, "orders", "read") ? orders.queries.countToConfirm() : 0,
    can(actor.permissions, "messages", "read") ? contact.inbox.toProcessCount() : 0,
    loadNotificationInbox(actor),
  ]);
  const counters = { orders: ordersToConfirm, messages: messagesToProcess };

  return (
    <AdminShell actor={actor} counters={counters} notifications={<NotificationBell unread={inbox.unread} items={inbox.items} />}>
      {maintenance.active ? (
        // The warning is shown in every screen while visitors get the maintenance page (docs/back-office/10 §1).
        <p role="status" className="border-warning mb-5 flex flex-wrap items-center gap-2 rounded-m border bg-surface-2 px-4 py-3 text-small">
          <TriangleAlert size={20} strokeWidth={2} aria-hidden="true" className="text-warning" />
          {banner.text}
          {isSuperAdminRole(actor.roleCode) && can(actor.permissions, "settings", "manage") ? (
            <Link href="/admin/parametres?onglet=maintenance" className="inline-flex min-h-11 items-center font-semibold underline">
              {banner.link}
            </Link>
          ) : null}
        </p>
      ) : null}
      {children}
    </AdminShell>
  );
}
