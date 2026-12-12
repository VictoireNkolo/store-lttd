import type { PublicPartner } from "../application/partner";

// Public port of the partners module: the page, the scrolling block of the home page and the menus read it.
// Only published partners inside their dates are ever returned (docs/front-office/07 §5).
export interface PublishedPartners {
  // Partners of the page, in the order of the admin; `typeSlug` keeps one category.
  forPage(options?: { typeSlug?: string }): Promise<PublicPartner[]>;
  // Partners of the scrolling block of the home page; empty when none: the block is hidden.
  forHome(): Promise<PublicPartner[]>;
  // Categories that have at least one partner on the page: the filters of the page.
  typesOnPage(): Promise<{ slug: string; name: string }[]>;
  // False: the page answers 404 and its menu entry and home block disappear.
  hasPagePartners(): Promise<boolean>;
}
