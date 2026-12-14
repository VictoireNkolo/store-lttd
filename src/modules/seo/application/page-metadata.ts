// Metadata of a public page (docs/front-office/08 §4, docs/back-office/07 §6): the content's own SEO first,
// then values generated from the content, then the defaults of the site. Pure: the entry point supplies the
// settings, the origin and the image addresses.

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;
const TITLE_MARK = "%s";

export type SeoDefaults = {
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  allowIndexing: boolean;
};

export type SiteMetadata = {
  // Public origin, no trailing slash (`APP_URL`, provisional until the hosting decision D10).
  origin: string;
  siteName: string;
  defaults: SeoDefaults;
  // 1200 × 630 share image of the site, relative address; null when none is set.
  defaultImageUrl: string | null;
};

export type PageSeoInput = {
  // Public path of the page: the canonical address is built from it only, never from the query string.
  path: string;
  // Name of the content; absent on the home page, which takes the default title.
  name?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  // Generated description (short description, lead, introduction).
  fallbackDescription?: string | null;
  imageUrl?: string | null;
  fallbackImageUrl?: string | null;
  type?: "website" | "product";
  noIndex?: boolean;
};

export type ResolvedMetadata = {
  title: string;
  description: string;
  canonicalUrl: string;
  imageUrl: string | null;
  type: "website" | "product";
  siteName: string;
  noIndex: boolean;
};

export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function canonicalPathOf(path: string): string {
  const [withoutFragment = ""] = path.split("#");
  const [clean = "/"] = withoutFragment.split("?");
  return clean.length > 1 ? clean.replace(/\/+$/, "") : clean;
}

function titleOf(site: SiteMetadata, input: PageSeoInput): string {
  const own = input.seoTitle?.trim();
  if (own) return own;
  if (!input.name) return site.defaults.defaultTitle;
  // The name is shortened, not the brand part of the template.
  const room = TITLE_MAX - (site.defaults.titleTemplate.length - TITLE_MARK.length);
  return site.defaults.titleTemplate.replace(TITLE_MARK, truncateAtWord(input.name, Math.max(room, 1)));
}

function descriptionOf(site: SiteMetadata, input: PageSeoInput): string {
  const own = input.seoDescription?.trim();
  if (own) return own;
  const generated = input.fallbackDescription?.trim();
  return generated ? truncateAtWord(generated, DESCRIPTION_MAX) : site.defaults.defaultDescription;
}

export function resolvePageMetadata(site: SiteMetadata, input: PageSeoInput): ResolvedMetadata {
  const image = input.imageUrl ?? input.fallbackImageUrl ?? site.defaultImageUrl;
  return {
    title: titleOf(site, input),
    description: descriptionOf(site, input),
    canonicalUrl: `${site.origin}${canonicalPathOf(input.path)}`,
    imageUrl: image ? `${site.origin}${image}` : null,
    type: input.type ?? "website",
    siteName: site.siteName,
    noIndex: input.noIndex === true || !site.defaults.allowIndexing,
  };
}
