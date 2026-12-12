import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { settings, storefront } from "@/composition-root";
import { JsonLd } from "@/modules/catalog/adapters/ui/json-ld";
import { ProductPageModal } from "@/modules/catalog/adapters/ui/product-page-modal";
import { StoreHeading, StoreScreen } from "@/modules/catalog/adapters/ui/store-screen";
import type { ProductDetailView } from "@/modules/catalog/application/storefront-types";
import { appOrigin } from "@/shared/http/app-origin";

type Params = Promise<{ slug: string }>;

const SCHEMA_AVAILABILITY = { available: "https://schema.org/InStock", comingSoon: "https://schema.org/PreOrder", unavailable: "https://schema.org/OutOfStock" } as const;

function productSchema(product: ProductDetailView, origin: string): Record<string, unknown> {
  const images = product.colors.flatMap((color) => color.images).flatMap((image) => (image.openGraphUrl ? [`${origin}${image.openGraphUrl}`] : []));
  const inStock = product.availability === "available" && product.variants.some((variant) => variant.stock > 0);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.ref,
    description: product.seo.description || product.shortDescription,
    ...(images.length > 0 ? { image: images } : {}),
    brand: { "@type": "Brand", name: product.brand.name },
    offers: {
      "@type": "Offer",
      url: `${origin}/store/produit/${product.slug}`,
      price: product.price.displayPrice,
      priceCurrency: "XAF",
      availability: inStock ? SCHEMA_AVAILABILITY.available : product.availability === "available" ? SCHEMA_AVAILABILITY.unavailable : SCHEMA_AVAILABILITY[product.availability],
      ...(product.price.campaignEndsAt ? { priceValidUntil: product.price.campaignEndsAt } : {}),
    },
  };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await storefront.catalog.product(slug);
  if (!product) return {};
  const origin = appOrigin();
  const images = product.seo.imageUrl ? [{ url: `${origin}${product.seo.imageUrl}`, width: 1200, height: 630, alt: product.name }] : undefined;
  return {
    title: { absolute: product.seo.title },
    description: product.seo.description,
    alternates: { canonical: `/store/produit/${product.slug}` },
    openGraph: { title: { absolute: product.seo.title }, description: product.seo.description, url: `${origin}/store/produit/${product.slug}`, siteName: "LTDD", locale: "fr_FR", images },
    twitter: { card: "summary_large_image", title: { absolute: product.seo.title }, description: product.seo.description, images: images?.map((image) => image.url) },
  };
}

// The address of a product opens the Store with the modal open (FO-04 §1): everything the search engines and
// the share cards need is in the HTML sent by the server.
export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await storefront.catalog.product(slug);
  if (!product) notFound();
  const whatsapp = await settings.reader.get("whatsapp");

  return (
    <>
      <meta property="og:type" content="product" />
      <meta property="product:price:amount" content={String(product.price.displayPrice)} />
      <meta property="product:price:currency" content="XAF" />
      <JsonLd data={productSchema(product, appOrigin())} />
      <StoreScreen searchParams={{}} lock={null} basePath="/store" heading={({ listing, query }) => <StoreHeading listing={listing} query={query} />} />
      <ProductPageModal product={product} whatsappNumber={whatsapp.number} />
    </>
  );
}
