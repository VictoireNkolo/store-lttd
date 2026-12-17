import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaigns } from "@/composition-root";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import type { SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";
import { getMessages } from "@/shared/i18n/messages";

// Prices depend on the time: computed at each request (the campaign bounds are minutes apart at most).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [campaign] = await campaigns.showcase.active();
  if (!campaign) return { title: getMessages().commerce.sales.metaTitle, robots: { index: false } };
  return seoMetadata({
    path: "/soldes",
    name: campaign.name,
    seoTitle: campaign.seoTitle,
    seoDescription: campaign.seoDescription,
    fallbackDescription: campaign.intro,
    imageId: campaign.seoImageId,
    fallbackImageId: campaign.bannerId,
    generatedCard: { kind: "campaign", key: campaign.slug },
  });
}

// /soldes: the active campaign of highest priority, with the Store filters; the others are linked as /soldes/[slug].
// 404 out of period.
export default async function SalesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [campaign, ...others] = await campaigns.showcase.active();
  if (!campaign) notFound();
  const productIds = await campaigns.showcase.discountedProductIds(campaign.id);
  return (
    <>
      <CampaignPage campaign={campaign} others={others} productIds={productIds} searchParams={await searchParams} basePath="/soldes" />
      <ContentShareButton name={campaign.name} target={{ contentType: "campaign", contentId: campaign.slug, path: "/soldes" }} className="pb-6" />
    </>
  );
}
