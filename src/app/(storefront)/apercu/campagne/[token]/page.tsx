import type { Metadata } from "next";
import { campaigns, storefront } from "@/composition-root";
import { CampaignPage } from "@/modules/campaigns/adapters/ui/campaign-page";
import type { SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { PreviewExpired, PreviewNotice } from "@/shared/ui/preview-notice";
import { previewSecret } from "@/shared/http/preview-secret";
import { getMessages } from "@/shared/i18n/messages";
import { verifyPreviewToken } from "@/shared/kernel/preview-token";

export const metadata: Metadata = { title: getMessages().adminTools.preview.title, robots: { index: false, follow: false }, referrer: "no-referrer" };

// Never cached: the page shows an unpublished campaign for a few minutes to whoever holds the signed link.
export const dynamic = "force-dynamic";

// Preview of a campaign page, whatever its status (decision of 17 Dec 2026): the same page as /soldes, priced by the
// server as it will be while the campaign runs, with a notice. The products cannot be clicked: nothing is orderable.
export default async function CampaignPreviewPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<SearchParams> }) {
  const { token } = await params;
  const secret = previewSecret();
  const subject = secret ? verifyPreviewToken(token, secret, new Date()) : null;
  const landing = subject?.kind === "campaign" ? await campaigns.landingPreview.execute(subject.id) : null;
  if (!landing) return <PreviewExpired configured={secret !== null} />;

  return (
    <>
      <PreviewNotice />
      <CampaignPage
        campaign={landing.campaign}
        others={[]}
        productIds={landing.productIds}
        searchParams={await searchParams}
        basePath={`/apercu/campagne/${token}`}
        preview={{ catalog: storefront.preview.catalogPricedBy(landing.pricing) }}
      />
    </>
  );
}
