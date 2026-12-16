import type { Metadata } from "next";
import { campaigns, media, pages, pricing, social } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { AccountsTab } from "@/modules/social/adapters/ui/admin/accounts-tab";
import { CalendarTab } from "@/modules/social/adapters/ui/admin/calendar-tab";
import { PublicationsTab, type PostDraft } from "@/modules/social/adapters/ui/admin/publications-tab";
import { ShareTab } from "@/modules/social/adapters/ui/admin/share-tab";
import { STATS_PERIODS, StatsTab, type StatsPeriod } from "@/modules/social/adapters/ui/admin/stats-tab";
import type { CalendarView } from "@/modules/social/application/calendar";
import { draftText } from "@/modules/social/application/share";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/modules/social/application/social";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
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
      {active === "publications" ? await publicationsTab(raw, canManagePosts) : null}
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

// The public path, name and visual of a campaign or a page, read through the public ports of their modules.
async function otherContent(raw: Awaited<SearchParams>): Promise<{ contentType: "campaign" | "page"; id: string; name: string; path: string; imageId: string | null } | null> {
  const campaignId = first(raw.campagne);
  if (campaignId) {
    const campaign = await campaigns.find(campaignId);
    return campaign ? { contentType: "campaign", id: campaign.id, name: campaign.name, path: `/soldes/${encodeURIComponent(campaign.slug)}`, imageId: campaign.bannerId ?? campaign.seoImageId } : null;
  }
  const pageId = first(raw.page);
  if (pageId) {
    const page = await pages.queries.findById(pageId);
    return page ? { contentType: "page", id: page.id, name: page.draft.title, path: `/${encodeURIComponent(page.slug)}`, imageId: page.draft.bannerId ?? page.draft.seoImageId } : null;
  }
  return null;
}

async function draftFromContent(raw: Awaited<SearchParams>): Promise<PostDraft | null> {
  const requestedProduct = first(raw.produit);
  if (requestedProduct) return draftFromProduct(requestedProduct);
  const content = await otherContent(raw);
  if (!content) return null;
  const settings = await social.settings.get();
  const text = draftText(
    settings,
    { contentType: content.contentType, contentId: content.id, name: content.name, brand: "", referencePrice: null, displayedPrice: null, path: content.path },
    getMessages().social.storefront.share.insteadOf,
  );
  return { title: content.name, contentType: content.contentType, contentId: content.id, link: `${appOrigin()}${content.path}`, text, sourceMediaId: content.imageId, contentName: content.name };
}

async function draftFromProduct(productId: string): Promise<PostDraft | null> {
  const [product] = await social.products.byIds([productId]);
  if (!product) return null;
  const [settings, [price]] = await Promise.all([social.settings.get(), pricing.display.pricesFor([{ productId: product.id }])]);
  const text = draftText(
    settings,
    {
      contentType: "product",
      contentId: product.id,
      name: product.name,
      brand: "",
      referencePrice: price ? formatPrice(fcfa(price.referencePrice)) : null,
      displayedPrice: price ? formatPrice(fcfa(price.displayPrice)) : null,
      path: `/store/produit/${encodeURIComponent(product.slug)}`,
    },
    getMessages().social.storefront.share.insteadOf,
  );
  return { title: product.name, contentType: "product", contentId: product.id, link: `${appOrigin()}/store/produit/${encodeURIComponent(product.slug)}`, text, sourceMediaId: product.imageId, contentName: product.name };
}

async function publicationsTab(raw: Awaited<SearchParams>, canManage: boolean) {
  const [posts, products] = await Promise.all([social.posts.list(), social.products.listAll()]);
  const [alerts, summaries, draft] = await Promise.all([
    social.stats.alertsFor(posts, social.products),
    pickedMedia(posts.map((post) => post.sourceMediaId)),
    canManage ? draftFromContent(raw) : null,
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
