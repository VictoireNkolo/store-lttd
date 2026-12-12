import type { PrismaClient } from "@prisma/client";
import type { DisplayPrice, DisplayPricing, PriceRequest } from "../../ports/display-pricing";

// Interim adapter until the campaigns module computes discounts (workflow/backlog.md, lot 6):
// the displayed price is the reference price, without any campaign.
export class ReferencePriceDisplayPricing implements DisplayPricing {
  constructor(private readonly prisma: PrismaClient) {}

  async pricesFor(requests: readonly PriceRequest[]): Promise<DisplayPrice[]> {
    if (requests.length === 0) return [];
    const productIds = [...new Set(requests.map((request) => request.productId))];
    const variantIds = [...new Set(requests.flatMap((request) => (request.variantId ? [request.variantId] : [])))];
    const [products, variants] = await Promise.all([
      this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, basePrice: true } }),
      variantIds.length > 0
        ? this.prisma.variant.findMany({ where: { id: { in: variantIds } }, select: { id: true, productId: true, price: true } })
        : Promise.resolve([]),
    ]);
    const basePrices = new Map(products.map((product) => [product.id, product.basePrice]));
    const variantsById = new Map(variants.map((variant) => [variant.id, variant]));

    return requests.flatMap((request) => {
      const basePrice = basePrices.get(request.productId);
      if (basePrice === undefined) return [];
      const variant = request.variantId ? variantsById.get(request.variantId) : undefined;
      if (request.variantId && variant?.productId !== request.productId) return [];
      const referencePrice = variant?.price ?? basePrice;
      return [{ productId: request.productId, variantId: request.variantId ?? null, referencePrice, displayPrice: referencePrice, discountPercent: null, campaign: null }];
    });
  }
}
