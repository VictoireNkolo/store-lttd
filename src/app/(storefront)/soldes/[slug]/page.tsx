import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaigns } from "@/composition-root";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const campaign = await campaigns.showcase.activeBySlug((await params).slug);
  if (!campaign) return { robots: { index: false } };
  return { title: campaign.seoTitle ?? campaign.name, description: campaign.seoDescription ?? campaign.intro.slice(0, 160) };
}

// /soldes/[slug] when several campaigns run at once (docs/front-office/05); 404 out of period.
export default async function CampaignBySlugPage({ params }: { params: Params }) {
  const { slug } = await params;
  const active = await campaigns.showcase.active();
  const campaign = active.find((candidate) => candidate.slug === slug);
  if (!campaign) notFound();
  return (
    <>
      <CampaignPage campaign={campaign} others={active.filter((other) => other.id !== campaign.id)} productHref={(productSlug) => `/store/produit/${productSlug}`} />
      <ContentShareButton name={campaign.name} target={{ contentType: "campaign", contentId: campaign.slug, path: `/soldes/${campaign.slug}` }} className="pb-6" />
    </>
  );
}
