import type { DisplayPricing } from "@/modules/campaigns/ports/display-pricing";
import type { OrderCatalog } from "@/modules/catalog/ports/orderable-variants";
import type { CheckoutDelivery } from "@/modules/delivery/ports/checkout-delivery";
import type { FulfillmentMode } from "./order";

export const MAX_CART_LINES = 50;
export const MAX_LINE_QUANTITY = 99;

export type CartRequestLine = { variantId: string; quantity: number };

// "unavailable": unknown, unpublished, not orderable or sold out; "insufficientStock": fewer pieces than asked.
export type LineIssue = "unavailable" | "insufficientStock";

export type VerifiedLine = {
  variantId: string;
  productId: string;
  productRef: string;
  productSlug: string;
  productName: string;
  brandName: string;
  color: string;
  size: string;
  mainMediaId: string | null;
  requestedQuantity: number;
  // What can be ordered: the requested quantity capped by the stock (0 when unavailable).
  quantity: number;
  maxQuantity: number;
  referencePrice: number;
  unitPrice: number;
  campaignId: string | null;
  campaignName: string | null;
  badgeLabel: string | null;
  lineTotal: number;
  issue: LineIssue | null;
};

// Delivery fee and total for the chosen reception mode; fee null = "à confirmer", zoneChosen false = no zone yet.
export type DeliveryQuote = { mode: FulfillmentMode; zoneChosen: boolean; deliveryFee: number | null; total: number };

export type CartVerification = {
  lines: VerifiedLine[];
  // Variants that no longer exist: the cart shows them as unavailable from its own data.
  missingVariantIds: string[];
  subtotal: number;
  discount: number;
  itemsTotal: number;
  quote: DeliveryQuote | null;
  valid: boolean;
};

// Server check of the cart (docs/front-office/06 §2): current prices through the campaigns port, stock and
// publication through the catalog port. Any price sent by the browser is ignored: it is never even read.
export class VerifyCart {
  constructor(private readonly deps: { catalog: OrderCatalog; pricing: DisplayPricing; delivery: CheckoutDelivery }) {}

  async execute(requested: readonly CartRequestLine[], fulfillment?: { mode: FulfillmentMode; zoneId: string | null }): Promise<CartVerification> {
    const merged = mergeLines(requested);
    const variants = await this.deps.catalog.variants(merged.map((line) => line.variantId));
    const variantsById = new Map(variants.map((variant) => [variant.variantId, variant]));
    const prices = await this.deps.pricing.pricesFor(variants.map((variant) => ({ productId: variant.productId, variantId: variant.variantId })));
    const pricesByVariant = new Map(prices.map((price) => [price.variantId, price]));

    const lines: VerifiedLine[] = [];
    const missingVariantIds: string[] = [];
    for (const request of merged) {
      const variant = variantsById.get(request.variantId);
      const price = pricesByVariant.get(request.variantId);
      if (!variant || !price) {
        missingVariantIds.push(request.variantId);
        continue;
      }
      const maxQuantity = variant.purchasable ? Math.min(variant.stock, MAX_LINE_QUANTITY) : 0;
      const quantity = Math.min(request.quantity, maxQuantity);
      const issue: LineIssue | null = maxQuantity === 0 ? "unavailable" : quantity < request.quantity ? "insufficientStock" : null;
      lines.push({
        variantId: variant.variantId,
        productId: variant.productId,
        productRef: variant.productRef,
        productSlug: variant.productSlug,
        productName: variant.productName,
        brandName: variant.brandName,
        color: variant.colorName,
        size: variant.size,
        mainMediaId: variant.mainMediaId,
        requestedQuantity: request.quantity,
        quantity,
        maxQuantity,
        referencePrice: price.referencePrice,
        unitPrice: price.displayPrice,
        campaignId: price.campaign?.id ?? null,
        campaignName: price.campaign?.name ?? null,
        badgeLabel: price.campaign?.badgeLabel ?? null,
        lineTotal: price.displayPrice * quantity,
        issue,
      });
    }

    const subtotal = lines.reduce((sum, line) => sum + line.referencePrice * line.quantity, 0);
    const itemsTotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    return {
      lines,
      missingVariantIds,
      subtotal,
      discount: subtotal - itemsTotal,
      itemsTotal,
      quote: fulfillment ? await this.quote(itemsTotal, fulfillment) : null,
      valid: lines.length > 0 && missingVariantIds.length === 0 && lines.every((line) => line.issue === null),
    };
  }

  private async quote(itemsTotal: number, fulfillment: { mode: FulfillmentMode; zoneId: string | null }): Promise<DeliveryQuote> {
    if (fulfillment.mode === "pickup") return { mode: "pickup", zoneChosen: true, deliveryFee: 0, total: itemsTotal };
    const zone = (await this.deps.delivery.options()).zones.find((candidate) => candidate.id === fulfillment.zoneId);
    const deliveryFee = zone?.fee ?? null;
    return { mode: "delivery", zoneChosen: zone !== undefined, deliveryFee, total: itemsTotal + (deliveryFee ?? 0) };
  }
}

function mergeLines(requested: readonly CartRequestLine[]): CartRequestLine[] {
  const byVariant = new Map<string, number>();
  for (const line of requested) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) continue;
    byVariant.set(line.variantId, Math.min(MAX_LINE_QUANTITY, (byVariant.get(line.variantId) ?? 0) + line.quantity));
  }
  return [...byVariant].slice(0, MAX_CART_LINES).map(([variantId, quantity]) => ({ variantId, quantity }));
}
