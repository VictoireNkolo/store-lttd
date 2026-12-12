import type { ReactNode } from "react";
import { identity } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import type { AdminActor } from "../../application/admin-actor";
import { AdminFrame, type FrameNavGroup } from "./admin-frame";
import { visibleNavigation } from "./admin-navigation";

export function AdminShell({ actor, children }: { actor: AdminActor; children: ReactNode }) {
  const nav = getMessages().admin.nav;
  const groups: FrameNavGroup[] = visibleNavigation(actor).map((group) => ({
    id: group.id,
    label: nav.groups[group.id as keyof typeof nav.groups] ?? "",
    items: group.items.map((item) => ({
      id: item.id,
      href: item.href,
      icon: item.icon,
      label: nav.items[item.id as keyof typeof nav.items] ?? item.id,
    })),
  }));

  return (
    <AdminFrame
      groups={groups}
      user={{ name: actor.name, roleName: actor.roleName }}
      idleTimeoutMinutes={identity.authPolicy.idleTimeoutMinutes}
    >
      {children}
    </AdminFrame>
  );
}
