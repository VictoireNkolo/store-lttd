import type { Metadata } from "next";
import { settings } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can, isSuperAdminRole } from "@/modules/identity/application/permissions";
import { SeoScreen } from "@/modules/seo/adapters/ui/seo-screen";
import { IntegrationsPanel } from "@/modules/settings/adapters/ui/integrations-panel";
import { SettingsGroupForm } from "@/modules/settings/adapters/ui/settings-group-form";
import { isSuperAdminOnly, SETTINGS_GROUPS, type SettingsGroup } from "@/modules/settings/application/settings-groups";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs } from "@/shared/ui/admin-tabs";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";

export const metadata: Metadata = { title: getMessages().admin.settings.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const INTEGRATIONS_TAB = "integrations";
const SEO_TAB = "seo";
// The URL segment of each tab (the screens are French, the keys are English).
const TAB_SLUGS: Record<string, string> = {
  identity: "identite",
  contactDetails: "coordonnees",
  whatsapp: "whatsapp",
  commerce: "commerce",
  appearance: "apparence",
  seo: "referencement",
  notifications: "notifications",
  maintenance: "maintenance",
  security: "securite",
  retention: "conservation",
  integrations: "integrations",
};

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("settings", "read");
  const { onglet } = await searchParams;
  const text = getMessages().admin;
  const isSuperAdmin = isSuperAdminRole(actor.roleCode);
  const canReadSeo = can(actor.permissions, "seo", "read");

  // The WhatsApp destination, the maintenance mode, the session policy and the integrations are for the Super administrator only.
  // The "Référencement" tab follows the rights of the `seo` module, not those of the settings.
  const generalGroups = SETTINGS_GROUPS.filter((group) => group !== "seo" && (isSuperAdmin || !isSuperAdminOnly(group)));
  const notificationsAt = generalGroups.indexOf("notifications");
  const tabIds = [
    ...generalGroups.slice(0, notificationsAt),
    ...(canReadSeo ? [SEO_TAB] : []),
    ...generalGroups.slice(notificationsAt),
    ...(isSuperAdmin ? [INTEGRATIONS_TAB] : []),
  ];
  const requested = tabIds.find((id) => TAB_SLUGS[id] === onglet);
  const active = requested ?? tabIds[0] ?? "identity";
  const canManage = can(actor.permissions, active === SEO_TAB ? "seo" : "settings", "manage");

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.settings.title}</h1>
        <p className="mt-2 text-small text-muted">{text.settings.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{text.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text.settings.tabsLabel}
        active={active}
        tabs={tabIds.map((id) => ({
          id,
          label: text.settings.tabs[id as keyof typeof text.settings.tabs],
          href: `/admin/parametres?onglet=${TAB_SLUGS[id]}`,
        }))}
      />
      {active === SEO_TAB ? (
        <SeoScreen canManage={canManage} canDeleteRedirects={canManage && isSuperAdmin} />
      ) : active === INTEGRATIONS_TAB ? (
        <IntegrationsPanel integrations={await settings.listIntegrations({ userId: actor.userId, isSuperAdmin })} />
      ) : (
        <GroupTab group={active as Exclude<SettingsGroup, "seo">} canManage={canManage} />
      )}
    </section>
  );
}

async function GroupTab({ group, canManage }: { group: Exclude<SettingsGroup, "seo">; canManage: boolean }) {
  const values = await settings.reader.get(group);
  return <SettingsGroupForm group={group} values={values} canManage={canManage} />;
}
