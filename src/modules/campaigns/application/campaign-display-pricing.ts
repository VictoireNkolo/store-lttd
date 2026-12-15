import type { CatalogPricingFacts } from "@/modules/catalog/ports/pricing-facts";
import type { Clock } from "@/shared/kernel/clock";
import type { DisplayPrice, DisplayPricing, PricePreviewRequest, PriceRequest } from "../ports/display-pricing";
import type { CampaignRepository } from "../ports/campaign-repository";
import { computeDisplayPrice, discountPercent } from "./display-price";

type Dependencies = { catalog: CatalogPricingFacts; campaigns: Pick<CampaignRepository, "activeRules">; clock: Clock };

// ComputeDisplayPrice (docs/commun/02 §6): the single source of the price shown on the card, the modal,
// the cart, the summary and the WhatsApp message.
export class CampaignDisplayPricing implements DisplayPricing {
  constructor(private readonly deps: Dependencies) {}

  pricesFor(requests: readonly PriceRequest[]): Promise<DisplayPrice[]> {
    return this.compute(requests, () => undefined);
  }

  previewPrices(requests: readonly PricePreviewRequest[]): Promise<DisplayPrice[]> {
    return this.compute(requests, (index) => requests[index]?.referencePrice);
  }

  private async compute(requests: readonly PriceRequest[], typedPrice: (index: number) => number | undefined): Promise<DisplayPrice[]> {
    if (requests.length === 0) return [];
    const now = this.deps.clock.now();
    const [facts, rules] = await Promise.all([this.deps.catalog.factsFor(requests), this.deps.campaigns.activeRules(now)]);
    const byKey = new Map(facts.map((fact) => [`${fact.productId}:${fact.variantId ?? ""}`, fact]));

    return requests.flatMap((request, index) => {
      const fact = byKey.get(`${request.productId}:${request.variantId ?? ""}`);
      if (!fact) return [];
      const referencePrice = typedPrice(index) ?? fact.variantPrice ?? fact.basePrice;
      const computed = computeDisplayPrice({ ...fact, referencePrice }, rules, now);
      const rule = computed.rule;
      return [
        {
          productId: fact.productId,
          variantId: fact.variantId,
          referencePrice: computed.referencePrice,
          displayPrice: computed.displayPrice,
          discountPercent: discountPercent(computed.referencePrice, computed.displayPrice),
          campaign: rule ? { id: rule.id, name: rule.name, badgeLabel: rule.badgeLabel, endsAt: rule.endsAt } : null,
        },
      ];
    });
  }
}
