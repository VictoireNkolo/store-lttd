import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { media, settings } from "@/composition-root";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";
import { effectiveIndexing } from "../../../application/indexing-policy";
import { resolvePageMetadata, type PageSeoInput, type ResolvedMetadata, type SiteMetadata } from "../../../application/page-metadata";
import type { ShareCardKind } from "../../../application/share-card";
import { generatedShareCardPath } from "./share-card-response";

const OPEN_GRAPH_SIZE = { width: 1200, height: 630 } as const;

// What the whole site shares: names, defaults, the default share image. Read once per request.
export const readSiteMetadata = cache(async (): Promise<SiteMetadata> => {
  const [seoSettings, identity] = await Promise.all([settings.reader.get("seo"), settings.reader.get("identity")]);
  const [defaultImage] = seoSettings.defaultImageId ? await media.library.summaries([seoSettings.defaultImageId]) : [];
  return { origin: appOrigin(), siteName: identity.shopName, defaults: { ...seoSettings, allowIndexing: effectiveIndexing(seoSettings.allowIndexing, process.env) }, defaultImageUrl: defaultImage?.openGraphUrl ?? null };
});

export type PageSeo = Omit<PageSeoInput, "fallbackImageUrl"> & {
  // Media identifiers: the 1200 × 630 card of the media is the share image (`imageUrl` when the card is already known).
  imageId?: string | null;
  fallbackImageId?: string | null;
  // Content whose generated card is shared when it has no share image of its own (decision of 17 Dec 2026): it comes
  // before `fallbackImageId`.
  generatedCard?: { kind: ShareCardKind; key: string };
};

async function cardUrls(ids: (string | null | undefined)[]): Promise<Map<string, string | null>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const summaries = await media.library.summaries(wanted);
  return new Map(summaries.map((summary) => [summary.id, summary.openGraphUrl]));
}

export async function resolveSeo(input: PageSeo): Promise<ResolvedMetadata> {
  const [site, cards] = await Promise.all([readSiteMetadata(), cardUrls([input.imageId, input.fallbackImageId])]);
  const { imageId, fallbackImageId, generatedCard, ...rest } = input;
  const ownImage = rest.imageUrl ?? (imageId ? (cards.get(imageId) ?? null) : null);
  return resolvePageMetadata(site, {
    ...rest,
    imageUrl: ownImage ?? (generatedCard ? await generatedShareCardPath(generatedCard.kind, generatedCard.key) : null),
    fallbackImageUrl: fallbackImageId ? (cards.get(fallbackImageId) ?? null) : null,
  });
}

// Title, description, canonical, Open Graph and Twitter card of a public page, rendered by the server
// (docs/front-office/08 §4). `canonical` and `og:url` never carry the query string, so that the UTM of a
// shared link stay out of them.
export async function seoMetadata(input: PageSeo): Promise<Metadata> {
  const resolved = await resolveSeo(input);
  const images = resolved.imageUrl ? [{ url: resolved.imageUrl, ...OPEN_GRAPH_SIZE, alt: input.name ?? resolved.siteName }] : undefined;
  return {
    title: { absolute: resolved.title },
    description: resolved.description,
    alternates: { canonical: resolved.canonicalUrl },
    ...(resolved.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: { absolute: resolved.title },
      description: resolved.description,
      url: resolved.canonicalUrl,
      siteName: resolved.siteName,
      locale: getMessages().seo.siteLocale,
      // `og:type=product` is not part of the typed API: the product page writes that tag itself.
      ...(resolved.type === "website" ? { type: "website" as const } : {}),
      images,
    },
    twitter: { card: "summary_large_image", title: { absolute: resolved.title }, description: resolved.description, images: images?.map((image) => image.url) },
  };
}
