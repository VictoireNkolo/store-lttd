// Public port of the campaigns module: the only source of the price shown to the customer
// (card, modal, cart, summary, WhatsApp message). Never stored, always computed by the server.
export type PriceRequest = { productId: string; variantId?: string | null };

export type AppliedCampaign = { id: string; name: string; badgeLabel: string; endsAt: Date | null };

export type DisplayPrice = {
  productId: string;
  variantId: string | null;
  // FCFA. Variant price when set, otherwise the product base price.
  referencePrice: number;
  // FCFA. Reference price after the single active campaign of the item, if any.
  displayPrice: number;
  discountPercent: number | null;
  campaign: AppliedCampaign | null;
};

// Product editor only: the price an administrator is typing, before it is saved (BO-05 §6).
export type PricePreviewRequest = PriceRequest & { referencePrice: number };

export interface DisplayPricing {
  // One result per request, in the same order; unknown products or variants are left out.
  pricesFor(requests: readonly PriceRequest[]): Promise<DisplayPrice[]>;
  // Same rules as pricesFor, from a reference price that is not stored yet. Never used for a customer-facing price.
  previewPrices(requests: readonly PricePreviewRequest[]): Promise<DisplayPrice[]>;
}
