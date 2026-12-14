import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaigns } from "@/composition-root";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";
import { getMessages } from "@/shared/i18n/messages";

// Prices depend on the time: computed at each request (the campaign bounds are minutes apart at most).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [campaign] = await campaigns.showcase.active();
  if (!campaign) return { title: getMessages().commerce.sales.metaTitle, robots: { index: false } };
  return { title: campaign.seoTitle ?? campaign.name, description: campaign.seoDescription ?? campaign.intro.slice(0, 160) };
}

// /soldes: the active campaign of highest priority; the others are linked as /soldes/[slug]. 404 out of period.
export default async function SalesPage() {
  const [campaign, ...others] = await campaigns.showcase.active();
  if (!campaign) notFound();
  return (
    <>
      <CampaignPage campaign={campaign} others={others} productHref={(slug) => `/store/produit/${slug}`} />
      <ContentShareButton name={campaign.name} target={{ contentType: "campaign", contentId: campaign.slug, path: "/soldes" }} className="pb-6" />
    </>
  );
}
