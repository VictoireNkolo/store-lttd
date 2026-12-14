import type { Metadata } from "next";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can, isSuperAdminRole } from "@/modules/identity/application/permissions";
import { SeoScreen } from "@/modules/seo/adapters/ui/seo-screen";
import { getMessages } from "@/shared/i18n/messages";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";

export const metadata: Metadata = { title: getMessages().seo.admin.title };

// SEO defaults and redirections for every role of the `seo` module (docs/back-office/02): the editor has no access
// to the general settings, where the same panel also appears as a tab.
export default async function SeoPage() {
  const actor = await requireAdminPermission("seo", "read");
  const canManage = can(actor.permissions, "seo", "manage");

  return (
    <section className="flex flex-col gap-5">
      <h1 className="font-display text-h1 uppercase leading-tight">{getMessages().seo.admin.title}</h1>
      {!canManage ? <ReadOnlyBanner>{getMessages().admin.common.readOnly}</ReadOnlyBanner> : null}
      <SeoScreen canManage={canManage} canDeleteRedirects={canManage && isSuperAdminRole(actor.roleCode)} />
    </section>
  );
}
