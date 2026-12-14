import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaigns } from "@/composition-root";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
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
  });
}

// /soldes: the active campaign of highest priority; the others are linked as /soldes/[slug]. 404 out of period.
export default async function SalesPage() {
  const [campaign, ...others] = await campaigns.showcase.active();
  if (!campaign) notFound();
  return <CampaignPage campaign={campaign} others={others} productHref={(slug) => `/store/produit/${slug}`} />;
}
