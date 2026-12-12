import type { ContactPageSettings, ModulePageOptions, PageKind } from "../application/page";
import type { Block } from "../application/page-blocks";

export type PublishedPage = {
  slug: string;
  kind: PageKind;
  title: string;
  lead: string;
  blocks: Block[];
  bannerId: string | null;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
  updatedAt: Date;
};

// Public port of the content module for pages: the storefront (and the menu builders) read published content only.
export interface PublishedPages {
  bySlug(slug: string): Promise<PublishedPage | null>;
  contactSettings(): Promise<ContactPageSettings>;
  moduleOptions(slug: string): Promise<ModulePageOptions>;
  // Published pages, to build menus and the footer.
  links(): Promise<{ slug: string; title: string }[]>;
}
