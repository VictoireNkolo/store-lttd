import type { PublicAmbassador, WearingAmbassador } from "../application/ambassador";

// Public port of the ambassadors module. The consent rule is applied here, on the server, for every reader
// (page, home block, product modal): an ambassador whose rights ended is never returned (docs/front-office/07 §3).
export interface PublishedAmbassadors {
  list(): Promise<PublicAmbassador[]>;
  bySlug(slug: string): Promise<PublicAmbassador | null>;
  // Block of the home page; empty when none: the section is hidden.
  forHome(): Promise<PublicAmbassador[]>;
  // "Porté par" slot of the product modal: the displayable ambassadors who wear this product.
  wearingProduct(productId: string): Promise<WearingAmbassador[]>;
  // Ambassadors of whom a product is worn: ambassadors that wear any of these products, by product.
  wearingProducts(productIds: readonly string[]): Promise<Record<string, WearingAmbassador[]>>;
}

// Dashboard alert (docs/back-office/06 §5): rights that end within `days` days.
export type ExpiringConsent = { id: string; name: string; consentEndDate: Date };

export interface AmbassadorConsentAlerts {
  expiringWithin(days: number): Promise<ExpiringConsent[]>;
}
