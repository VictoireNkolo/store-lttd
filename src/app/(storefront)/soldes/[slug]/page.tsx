import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaigns } from "@/composition-root";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import type { SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await campaigns.showcase.activeBySlug(slug);
  if (!campaign) return { robots: { index: false } };
  return seoMetadata({
    path: `/soldes/${slug}`,
    name: campaign.name,
    seoTitle: campaign.seoTitle,
    seoDescription: campaign.seoDescription,
    fallbackDescription: campaign.intro,
    imageId: campaign.seoImageId,
    fallbackImageId: campaign.bannerId,
    generatedCard: { kind: "campaign", key: campaign.slug },
  });
}

// /soldes/[slug] when several campaigns run at once (docs/front-office/05); 404 out of period.
export default async function CampaignBySlugPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const { slug } = await params;
  const active = await campaigns.showcase.active();
  const campaign = active.find((candidate) => candidate.slug === slug);
  if (!campaign) notFound();
  const productIds = await campaigns.showcase.discountedProductIds(campaign.id);
  return (
    <>
      <CampaignPage
        campaign={campaign}
        others={active.filter((other) => other.id !== campaign.id)}
        productIds={productIds}
        searchParams={await searchParams}
        basePath={`/soldes/${campaign.slug}`}
      />
      <ContentShareButton name={campaign.name} target={{ contentType: "campaign", contentId: campaign.slug, path: `/soldes/${campaign.slug}` }} className="pb-6" />
    </>
  );
}
