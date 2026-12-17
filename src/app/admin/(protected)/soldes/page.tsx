import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { campaigns } from "@/composition-root";
import { CAMPAIGN_STATUS_TONES, DOUALA_DATE_TIME } from "@/modules/campaigns/adapters/ui/campaign-status";
import { CAMPAIGN_SORT_FIELDS, type CampaignSortField } from "@/modules/campaigns/application/campaign-admin";
import { CAMPAIGN_KINDS, hasNoTargetLeft, type CampaignStatus } from "@/modules/campaigns/application/campaign";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { FormMessage } from "@/shared/ui/form-message";
import { ListSearch } from "@/shared/ui/list-search";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { SortHeader } from "@/shared/ui/sort-header";
import { PreviewLink } from "@/shared/ui/preview-link";
import { TableFrame } from "@/shared/ui/table-frame";
import { StatusBadge } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().commerce.admin.campaigns.title };

const PATH = "/admin/soldes";
const STATUSES: CampaignStatus[] = ["active", "scheduled", "disabled", "ended"];
const DEFAULT_SORT = { field: "period", direction: "desc" } as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// /admin/soldes (docs/back-office/06 §1): computed status, dates and number of products concerned.
export default async function CampaignsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("campaigns", "read");
  const params = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.campaigns;
  const common = messages.admin.common;
  const canManage = can(actor.permissions, "campaigns", "manage");

  const sort = parseSort<CampaignSortField>(params, CAMPAIGN_SORT_FIELDS, DEFAULT_SORT);
  const query = {
    search: single(params.q)?.slice(0, 100),
    status: STATUSES.find((status) => status === single(params.statut)),
    kind: CAMPAIGN_KINDS.find((kind) => kind === single(params.type)),
    sort,
  };
  const list = await campaigns.list.execute(query);

  const href = (changes: Record<string, string | undefined>) => listHref(PATH, params, changes);
  const sortHref = (field: CampaignSortField) => {
    const next = nextSort(sort, field);
    return href({ tri: next.field, sens: next.direction });
  };
  const direction = (field: CampaignSortField) => (sort.field === field ? sort.direction : null);
  const chips = [
    query.search ? filterChip("q", common.search, query.search, href({ q: undefined })) : null,
    query.status ? filterChip("statut", text.columns.status, text.status[query.status], href({ statut: undefined })) : null,
    query.kind ? filterChip("type", text.fields.kind, text.kinds[query.kind], href({ type: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="max-w-prose">
          <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
          <p className="mt-2 text-small text-muted">{text.intro}</p>
        </div>
        {canManage ? (
          <Link href="/admin/soldes/nouveau" className={buttonClasses("primary")}>
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            {text.add}
          </Link>
        ) : null}
      </header>

      {canManage ? null : <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner>}
      {params.supprimee ? <FormMessage tone="success">{text.deleted}</FormMessage> : null}

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {single(params.tri) ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={common.search} placeholder={messages.adminTools.campaigns.searchPlaceholder} />
        <SelectField label={text.columns.status} name="statut" defaultValue={query.status ?? ""} placeholder={common.all} options={STATUSES.map((status) => ({ value: status, label: text.status[status] }))} />
        <SelectField label={text.fields.kind} name="type" defaultValue={query.kind ?? ""} placeholder={common.all} options={CAMPAIGN_KINDS.map((kind) => ({ value: kind, label: text.kinds[kind] }))} />
        <div className="flex gap-2 xl:justify-end">
          <button type="submit" className={buttonClasses("outline")}>
            {common.filter}
          </button>
        </div>
      </form>

      <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined, type: undefined })} />
      <p className="text-small text-muted" aria-live="polite">
        {common.results.replace("{count}", String(list.length))}
      </p>

      {list.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{common.emptyTitle}</p>
          <p className="text-small text-muted">{common.emptyText}</p>
        </div>
      ) : (
        <TableFrame label={text.title}>
          <table className="w-full min-w-max text-small" aria-label={text.title}>
            <thead className="border-b border-border">
              <tr>
                <SortHeader label={text.columns.name} href={sortHref("name")} direction={direction("name")} />
                <SortHeader label={text.columns.discount} href={sortHref("discount")} direction={direction("discount")} className="hidden md:table-cell" />
                <SortHeader label={text.columns.period} href={sortHref("period")} direction={direction("period")} className="hidden md:table-cell" />
                <SortHeader label={text.columns.products} href={sortHref("products")} direction={direction("products")} className="hidden lg:table-cell" />
                <SortHeader label={text.columns.status} href={sortHref("status")} direction={direction("status")} />
              </tr>
            </thead>
            <tbody>
              {list.map((campaign) => (
                <tr key={campaign.id} className="border-b border-border align-top last:border-b-0">
                  <td className="min-w-48 max-w-xs p-3">
                    <Link href={`/admin/soldes/${campaign.id}`} className="font-semibold hover:underline">
                      {campaign.name}
                    </Link>
                    <p className="text-caption text-muted">
                      {text.kinds[campaign.kind]} · /soldes/{campaign.slug}
                    </p>
                    <PreviewLink href={`/admin/soldes/${campaign.id}/apercu`} name={campaign.name} variant="ghost" />
                  </td>
                  <td className="hidden whitespace-nowrap p-3 md:table-cell">
                    {campaign.discountType === "percentage" ? `-${campaign.value} %` : campaign.discountType === "amount" ? `-${formatPrice(fcfa(campaign.value))}` : text.fixedPriceShort}
                  </td>
                  <td className="hidden p-3 md:table-cell">{text.period.replace("{start}", DOUALA_DATE_TIME.format(campaign.startsAt)).replace("{end}", DOUALA_DATE_TIME.format(campaign.endsAt))}</td>
                  <td className="hidden whitespace-nowrap p-3 lg:table-cell">{text.productCount.replace("{count}", String(campaign.productCount))}</td>
                  <td className="p-3">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge tone={CAMPAIGN_STATUS_TONES[campaign.status]}>{text.status[campaign.status]}</StatusBadge>
                      {hasNoTargetLeft(campaign) ? <StatusBadge tone="danger">{text.targetsRemoved}</StatusBadge> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableFrame>
      )}
    </section>
  );
}
