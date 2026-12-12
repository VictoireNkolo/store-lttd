import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { campaigns } from "@/composition-root";
import { CAMPAIGN_STATUS_TONES, DOUALA_DATE_TIME } from "@/modules/campaigns/adapters/ui/campaign-status";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { StatusBadge } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().commerce.admin.campaigns.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// /admin/soldes (docs/back-office/06 §1): computed status, dates and number of products concerned.
export default async function CampaignsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("campaigns", "read");
  const params = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.campaigns;
  const canManage = can(actor.permissions, "campaigns", "manage");
  const list = await campaigns.list.execute();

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

      {canManage ? null : <ReadOnlyBanner>{messages.admin.common.readOnly}</ReadOnlyBanner>}
      {params.supprimee ? <FormMessage tone="success">{text.deleted}</FormMessage> : null}

      {list.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.admin.common.emptyTitle}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((campaign) => (
            <li key={campaign.id} className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-12 md:items-center">
              <div className="min-w-0 md:col-span-4">
                <Link href={`/admin/soldes/${campaign.id}`} className="font-semibold hover:underline">
                  {campaign.name}
                </Link>
                <p className="text-caption text-muted">
                  {text.kinds[campaign.kind]} · /soldes/{campaign.slug}
                </p>
              </div>
              <p className="text-small md:col-span-2">
                <span className="sr-only">{text.columns.discount} : </span>
                {campaign.discountType === "percentage" ? `-${campaign.value} %` : campaign.discountType === "amount" ? `-${formatPrice(fcfa(campaign.value))}` : text.fixedPriceShort}
              </p>
              <p className="text-small md:col-span-3">
                <span className="sr-only">{text.columns.period} : </span>
                {text.period.replace("{start}", DOUALA_DATE_TIME.format(campaign.startsAt)).replace("{end}", DOUALA_DATE_TIME.format(campaign.endsAt))}
              </p>
              <p className="text-small md:col-span-1">{text.productCount.replace("{count}", String(campaign.productCount))}</p>
              <div className="md:col-span-2 md:text-right">
                <StatusBadge tone={CAMPAIGN_STATUS_TONES[campaign.status]}>{text.status[campaign.status]}</StatusBadge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
