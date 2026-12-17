import type { ReactNode } from "react";
import { settings } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import type { AdminActor } from "../../application/admin-actor";
import { AdminFrame, type FrameNavGroup } from "./admin-frame";
import { visibleNavigation } from "./admin-navigation";

// counters: badge next to a menu item and in the top bar (e.g. orders to confirm), by navigation item id.
export async function AdminShell({ actor, children, counters = {}, notifications }: { actor: AdminActor; children: ReactNode; counters?: Partial<Record<string, number>>; notifications?: ReactNode }) {
  const nav = getMessages().admin.nav;
  const { sessionIdleMinutes } = await settings.reader.get("security");
  const groups: FrameNavGroup[] = visibleNavigation(actor).map((group) => ({
    id: group.id,
    label: nav.groups[group.id as keyof typeof nav.groups] ?? "",
    items: group.items.map((item) => ({
      id: item.id,
      href: item.href,
      icon: item.icon,
      label: nav.items[item.id as keyof typeof nav.items] ?? item.id,
      count: counters[item.id] ?? 0,
    })),
  }));

  return (
    <AdminFrame
      groups={groups}
      user={{ name: actor.name, roleName: actor.roleName }}
      idleTimeoutMinutes={sessionIdleMinutes}
      notifications={notifications}
    >
      {children}
    </AdminFrame>
  );
}
