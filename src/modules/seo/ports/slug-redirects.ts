// Where a content lives on the storefront. The URL structure is French and public (docs/commun/02).
export type PublicLocation =
  | { kind: "product" | "brand" | "series" | "page" | "campaign"; slug: string }
  | { kind: "category"; typeSlug: string; slug: string };

// Public port of the seo module: the modules that own a slug call it when a slug is created or changed,
// so that the old address keeps working with a 301 (BO-07 §6, BO-07.7).
export interface SlugRedirects {
  // `previous` is null when the content is new: its address is then freed from any older redirect.
  slugChanged(previous: PublicLocation | null, current: PublicLocation): Promise<void>;
}
