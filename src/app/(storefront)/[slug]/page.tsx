import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { delivery, pages } from "@/composition-root";
import { DeliveryZonesSection } from "@/modules/delivery/adapters/ui/delivery-zones-section";
import { DEDICATED_SLUGS, faqJsonLd, loadImages, pageImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { DELIVERY_PAGE_SLUG } from "@/modules/content/application/page";
import { PageBlocksView } from "@/modules/content/adapters/ui/page-blocks-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { getMessages } from "@/shared/i18n/messages";

// The pages come from the administration and change without a deployment.
export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

async function findPage(slug: string) {
  if (DEDICATED_SLUGS.includes(slug)) return null;
  const page = await pages.published.bySlug(slug);
  return page?.kind === "institutional" ? page : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const page = await findPage(slug);
  return page ? pageMetadata(page, `/${slug}`) : {};
}

// Any page created in the admin is served here (docs/front-office/07 §7, BO-07.2).
export default async function ContentPage({ params }: { params: Params }) {
  const { slug } = await params;
  const page = await findPage(slug);
  if (!page) notFound();

  const text = getMessages().contentPages.storefront.page;
  const [images, banner, deliveryOptions] = await Promise.all([pageImages(page), loadImages([page.bannerId]), slug === DELIVERY_PAGE_SLUG ? delivery.storefront.options() : null]);
  const jsonLd = faqJsonLd(page.blocks);
  const updated = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Douala" }).format(page.updatedAt);

  return (
    <article>
      <PageHeader title={page.title} lead={page.lead} banner={page.bannerId ? (banner[page.bannerId] ?? null) : null} share={{ contentType: "page", contentId: page.slug, path: `/${page.slug}` }} />
      {deliveryOptions ? <DeliveryZonesSection options={deliveryOptions} /> : null}
      <PageBlocksView blocks={page.blocks} images={images} tocLabel={text.toc} />
      <p className="py-5 text-small text-muted">{text.updatedAt.replace("{date}", updated)}</p>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} /> : null}
    </article>
  );
}
