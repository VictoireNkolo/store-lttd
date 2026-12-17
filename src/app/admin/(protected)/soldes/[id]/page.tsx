import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { campaigns, media } from "@/composition-root";
import { deleteCampaignAction, duplicateCampaignAction } from "@/modules/campaigns/adapters/in/next/campaign-actions";
import { CampaignForm, type CampaignFormValues } from "@/modules/campaigns/adapters/ui/campaign-form";
import { CampaignPreviewPanel } from "@/modules/campaigns/adapters/ui/campaign-preview-panel";
import { CAMPAIGN_STATUS_TONES } from "@/modules/campaigns/adapters/ui/campaign-status";
import { hasNoTargetLeft } from "@/modules/campaigns/application/campaign";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { PublishOnSocialLink } from "@/modules/social/adapters/ui/publish-on-social-link";
import { getMessages } from "@/shared/i18n/messages";
import { toDoualaInput } from "@/shared/kernel/douala-time";
import { ActionForm } from "@/shared/ui/action-form";
import { FormMessage } from "@/shared/ui/form-message";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { generatedShareCardPath } from "@/modules/seo/adapters/in/next/share-card-response";
import { PreviewLink } from "@/shared/ui/preview-link";
import { StatusBadge } from "@/shared/ui/status-badge";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DAY_MS = 86_400_000;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const text = getMessages().commerce.admin.campaigns;
  if (id === "nouveau") return { title: text.newTitle };
  return { title: (await campaigns.find(id))?.name ?? text.title };
}

export default async function CampaignEditorPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const actor = await requireAdminPermission("campaigns", "read");
  const { id } = await params;
  const query = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.campaigns;
  const isNew = id === "nouveau";
  const canManage = can(actor.permissions, "campaigns", "manage");
  const canPublishOnSocial = can(actor.permissions, "socialPosts", "manage");
  if (isNew && !canManage) await requireAdminPermission("campaigns", "manage");

  const [campaign, options] = await Promise.all([isNew ? null : campaigns.find(id), campaigns.targetOptions()]);
  if (!isNew && !campaign) notFound();
  const [preview, bannerSummaries] = await Promise.all([
    campaign ? campaigns.preview.execute({ campaignId: campaign.id }) : null,
    media.library.summaries([campaign?.bannerId, campaign?.mobileBannerId, campaign?.seoImageId].filter((mediaId): mediaId is string => Boolean(mediaId))),
  ]);
  const summary = (mediaId: string | null | undefined) => bannerSummaries.filter((item) => item.id === mediaId);

  const now = new Date();
  const values: CampaignFormValues = campaign
    ? { ...campaign, startsAt: toDoualaInput(campaign.startsAt), endsAt: toDoualaInput(campaign.endsAt), seoTitle: campaign.seoTitle ?? "", seoDescription: campaign.seoDescription ?? "" }
    : {
        id: null,
        name: "",
        slug: "",
        kind: "sale",
        discountType: "percentage",
        value: 20,
        scope: "all",
        targetIds: [],
        excludedProductIds: [],
        fixedPrices: {},
        startsAt: toDoualaInput(now),
        endsAt: toDoualaInput(new Date(now.getTime() + 7 * DAY_MS)),
        priority: 0,
        enabled: false,
        badgeLabel: "",
        intro: "",
        showInMenu: true,
        showCountdown: true,
        showInAnnouncementBar: false,
        announcementText: "",
        seoTitle: "",
        seoDescription: "",
      };

  return (
    <section className="flex flex-col gap-5">
      <Link href="/admin/soldes" className="inline-flex min-h-11 items-center gap-1 self-start text-small text-muted hover:text-text">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {text.back}
      </Link>
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="font-display text-h1 uppercase leading-tight">{campaign?.name ?? text.newTitle}</h1>
          {preview ? (
            <p className="mt-1">
              <StatusBadge tone={CAMPAIGN_STATUS_TONES[preview.status]}>{text.status[preview.status]}</StatusBadge>
            </p>
          ) : null}
        </div>
        {campaign ? <PreviewLink href={`/admin/soldes/${campaign.id}/apercu`} name={campaign.name} /> : null}
        {campaign && (canManage || canPublishOnSocial) ? (
          <div className="flex flex-wrap gap-2">
            {canPublishOnSocial && (preview?.status === "active" || preview?.status === "scheduled") ? <PublishOnSocialLink type="campaign" id={campaign.id} /> : null}
            <ActionForm action={duplicateCampaignAction} submitLabel={text.duplicate} fieldsClassName="contents">
              <input type="hidden" name="campaignId" value={campaign.id} />
            </ActionForm>
            <ActionForm
              action={deleteCampaignAction}
              submitLabel={text.delete}
              variant="danger"
              fieldsClassName="contents"
              confirm={{ title: text.deleteTitle, message: text.deleteText, confirmLabel: text.delete }}
            >
              <input type="hidden" name="campaignId" value={campaign.id} />
            </ActionForm>
          </div>
        ) : null}
      </header>

      {canManage ? null : <ReadOnlyBanner>{messages.admin.common.readOnly}</ReadOnlyBanner>}
      {query.cree ? <FormMessage tone="success">{text.created}</FormMessage> : null}
      {query.copie ? <FormMessage tone="success">{text.duplicated}</FormMessage> : null}
      {campaign && hasNoTargetLeft(campaign) ? <FormMessage tone="error">{text.targetsRemovedText}</FormMessage> : null}

      {preview ? <CampaignPreviewPanel preview={preview} /> : null}

      <CampaignForm
        generatedCardUrl={campaign ? await generatedShareCardPath("campaign", campaign.slug) : null}
        values={values}
        options={options} banners={{ desktop: summary(campaign?.bannerId), mobile: summary(campaign?.mobileBannerId) }} seoImage={summary(campaign?.seoImageId)[0] ?? null} readOnly={!canManage} />
    </section>
  );
}
