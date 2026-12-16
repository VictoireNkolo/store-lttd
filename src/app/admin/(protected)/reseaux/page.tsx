import type { Metadata } from "next";
import { media, social } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can, type RolePermissions } from "@/modules/identity/application/permissions";
import { AccountsTab } from "@/modules/social/adapters/ui/admin/accounts-tab";
import { CalendarTab } from "@/modules/social/adapters/ui/admin/calendar-tab";
import { PublicationsTab } from "@/modules/social/adapters/ui/admin/publications-tab";
import type { PostDraft } from "@/modules/social/application/draft-from-content";
import type { PublishableContent } from "@/modules/social/application/publish-link";
import { ShareTab } from "@/modules/social/adapters/ui/admin/share-tab";
import { STATS_PERIODS, StatsTab, type StatsPeriod } from "@/modules/social/adapters/ui/admin/stats-tab";
import type { CalendarView } from "@/modules/social/application/calendar";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/modules/social/application/social";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs } from "@/shared/ui/admin-tabs";

export const metadata: Metadata = { title: getMessages().social.admin.title };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Tab = "accounts" | "publications" | "calendar" | "stats" | "share";

const TAB_SLUGS: Record<Tab, string> = { accounts: "comptes", publications: "publications", calendar: "calendrier", stats: "statistiques", share: "partage" };
const DAY_MS = 86_400_000;
const DOUALA_OFFSET_MS = 3_600_000;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function todayInDouala(): string {
  return new Date(Date.now() + DOUALA_OFFSET_MS).toISOString().slice(0, 10);
}

// /admin/reseaux (docs/back-office/08): accounts (socialAccounts), then share settings, publications, calendar and
// statistics (socialPosts). Every tab is checked on the server; a role without the right never receives the data.
export default async function SocialPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("socialPosts", "read");
  const raw = await searchParams;
  const messages = getMessages();
  const t = messages.social.admin;
  const canSeeAccounts = can(actor.permissions, "socialAccounts", "read");
  const canManageAccounts = can(actor.permissions, "socialAccounts", "manage");
  const canManagePosts = can(actor.permissions, "socialPosts", "manage");

  const available: Tab[] = [...(canSeeAccounts ? (["accounts"] as const) : []), "publications", "calendar", "stats", "share"];
  const requested = (Object.keys(TAB_SLUGS) as Tab[]).find((tab) => TAB_SLUGS[tab] === first(raw.onglet));
  const active = requested && available.includes(requested) ? requested : (available[0] as Tab);
  const tabs = available.map((tab) => ({ id: tab, label: t.tabs[tab], href: `/admin/reseaux?onglet=${TAB_SLUGS[tab]}` }));

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{t.title}</h1>
        <p className="mt-2 text-small text-muted">{t.intro}</p>
      </header>
      <AdminTabs tabs={tabs} active={active} label={t.tabsLabel} />
      {active === "accounts" ? <AccountsTab accounts={await social.accounts.all()} canManage={canManageAccounts} /> : null}
      {active === "share" ? await shareTab(canManagePosts) : null}
      {active === "publications" ? await publicationsTab(raw, canManagePosts, actor.permissions) : null}
      {active === "calendar" ? await calendarTab(raw) : null}
      {active === "stats" ? await statsTab(raw) : null}
    </section>
  );
}

async function pickedMedia(ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  return new Map((wanted.length > 0 ? await media.library.summaries(wanted) : []).map((summary) => [summary.id, summary]));
}

async function shareTab(canManage: boolean) {
  const settings = await social.settings.get();
  const summaries = await pickedMedia(settings.galleryIds);
  const pick = (ids: (string | null)[]) => ids.flatMap((id) => (id && summaries.get(id) ? [summaries.get(id)!] : []));
  return <ShareTab settings={settings} gallery={pick(settings.galleryIds)} canManage={canManage} origin={appOrigin()} />;
}

const PARAMS: [PublishableContent, string][] = [["product", "produit"], ["campaign", "campagne"], ["page", "page"]];

// The prefilled draft asked by `?produit=`, `?campagne=` or `?page=`: read through the social service, which checks that the actor
// may read the module the content comes from.
async function draftFromContent(raw: Awaited<SearchParams>, permissions: RolePermissions): Promise<PostDraft | null> {
  const requested = PARAMS.find(([, param]) => first(raw[param]));
  if (!requested) return null;
  return social.draftFromContent.execute({ type: requested[0], id: first(raw[requested[1]]), canRead: (permission) => can(permissions, permission, "read") });
}

async function publicationsTab(raw: Awaited<SearchParams>, canManage: boolean, permissions: RolePermissions) {
  const [posts, products] = await Promise.all([social.posts.list(), social.products.listAll()]);
  const [alerts, summaries, draft] = await Promise.all([
    social.stats.alertsFor(posts, social.products),
    pickedMedia(posts.map((post) => post.sourceMediaId)),
    canManage ? draftFromContent(raw, permissions) : null,
  ]);
  if (draft?.sourceMediaId && !summaries.has(draft.sourceMediaId)) for (const [id, summary] of await pickedMedia([draft.sourceMediaId])) summaries.set(id, summary);
  return <PublicationsTab posts={posts} alerts={alerts} summaries={summaries} products={products.map((product) => ({ id: product.id, name: product.name }))} draft={draft} canManage={canManage} />;
}

async function calendarTab(raw: Awaited<SearchParams>) {
  const today = todayInDouala();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(first(raw.date)) ? first(raw.date) : today;
  const view: CalendarView = first(raw.vue) === "week" ? "week" : "month";
  const requested = first(raw.reseau);
  const network = (SOCIAL_NETWORKS as readonly string[]).includes(requested) ? (requested as SocialNetwork) : null;
  return <CalendarTab posts={await social.posts.list()} view={view} anchor={date} network={network} today={today} />;
}

async function statsTab(raw: Awaited<SearchParams>) {
  const requested = first(raw.periode);
  const period: StatsPeriod = (STATS_PERIODS as readonly string[]).includes(requested) ? (requested as StatsPeriod) : "30";
  const to = new Date();
  const stats = await social.stats.overview({ from: new Date(to.getTime() - Number(period) * DAY_MS), to });
  const productIds = stats.topShared.filter((row) => row.contentType === "product").map((row) => row.contentId);
  const names = Object.fromEntries((productIds.length > 0 ? await social.products.byIds(productIds) : []).map((product) => [`product:${product.id}`, product.name]));
  return <StatsTab stats={stats} period={period} contentNames={names} />;
}
