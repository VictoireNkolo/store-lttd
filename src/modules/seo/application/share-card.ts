import { truncateAtWord } from "./page-metadata";

// Share card generated for a content without its own share image (docs/front-office/08 §4, docs/back-office/07 §6):
// black background, photo, name, displayed price, logo and the yellow corner of the charter.
export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;

// Short hash of what the card shows. It is part of the address: the card is cached for a long time, and any change of
// the name, the price or the photo gives a new address.
export function shareCardVersion(parts: readonly string[]): string {
  let hash = 2166136261;
  for (const char of parts.join("\u0000")) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(36);
}

export function shareCardPath(productSlug: string, parts: readonly string[]): string {
  return `/partage/produit/${productSlug}?v=${shareCardVersion(parts)}`;
}

// What a product shows on its card, as the storefront knows it (structural: the seo module does not import the catalog).
export type ShareCardProduct = { slug: string; name: string; price: { displayPrice: number }; colors: { images: { id: string; revision: number }[] }[] };

// Address of the generated card of a product that has no share image of its own.
export function productShareCardPath(product: ShareCardProduct): string {
  const photo = product.colors[0]?.images[0];
  return shareCardPath(product.slug, [product.name, String(product.price.displayPrice), photo ? `${photo.id}:${photo.revision}` : ""]);
}

export function splitCardName(name: string, max: number): string {
  return truncateAtWord(name.trim(), max);
}
