import type { Metadata } from "next";
import { identityAdmin } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { RolesPanel } from "@/modules/identity/adapters/ui/roles-panel";
import { UsersPanel } from "@/modules/identity/adapters/ui/users-panel";
import { can, isSuperAdminRole } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs } from "@/shared/ui/admin-tabs";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";

export const metadata: Metadata = { title: getMessages().admin.users.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("users", "read");
  const { onglet, role } = await searchParams;
  const active = onglet === "roles" ? "roles" : "users";
  const text = getMessages().admin;
  // Writing needs the module permission and the Super administrator role; the use cases check it again.
  const canManage = can(actor.permissions, "users", "manage") && isSuperAdminRole(actor.roleCode);
  const [users, roles] = await Promise.all([identityAdmin.queries.listUsers(), identityAdmin.queries.listRoles()]);

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.users.title}</h1>
        <p className="mt-2 text-small text-muted">{text.users.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{text.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text.users.tabsLabel}
        active={active}
        tabs={[
          { id: "users", label: text.users.tabs.users, href: "/admin/utilisateurs" },
          { id: "roles", label: text.users.tabs.roles, href: "/admin/utilisateurs?onglet=roles" },
        ]}
      />
      {active === "roles" ? (
        <RolesPanel roles={roles} selectedRoleId={typeof role === "string" ? role : null} canManage={canManage} />
      ) : (
        <UsersPanel users={users} roles={roles} currentUserId={actor.userId} canManage={canManage} />
      )}
    </section>
  );
}
