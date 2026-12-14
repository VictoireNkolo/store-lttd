import type { PublicLocation } from "../ports/slug-redirects";

export type { PublicLocation };

export function publicPathOf(location: PublicLocation): string {
  switch (location.kind) {
    case "product":
      return `/store/produit/${location.slug}`;
    case "category":
      return `/store/${location.typeSlug}/${location.slug}`;
    case "brand":
      return `/marques/${location.slug}`;
    case "series":
      return `/series/${location.slug}`;
    case "campaign":
      return `/soldes/${location.slug}`;
    case "page":
      return `/${location.slug}`;
  }
}
