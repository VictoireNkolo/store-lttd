import { isActive, type PricingRule } from "./campaign";

const ROUNDING_STEP = 100;

// The catalog facts a campaign scope is matched against. `referencePrice` is variant.price ?? product.basePrice.
export type PricedItem = {
  productId: string;
  variantId: string | null;
  referencePrice: number;
  // The categories of the product and their parents.
  categoryIds: readonly string[];
  brandId: string;
  seriesId: string | null;
};

export type ComputedPrice = { referencePrice: number; displayPrice: number; rule: PricingRule | null };

export function isTargeted(rule: PricingRule, item: PricedItem): boolean {
  if (rule.excludedProductIds.includes(item.productId)) return false;
  switch (rule.scope) {
    case "all":
      return true;
    case "categories":
      return item.categoryIds.some((id) => rule.targetIds.includes(id));
    case "brands":
      return rule.targetIds.includes(item.brandId);
    case "series":
      return item.seriesId !== null && rule.targetIds.includes(item.seriesId);
    case "products":
      return rule.targetIds.includes(item.productId);
    case "variants":
      return item.variantId !== null && rule.targetIds.includes(item.variantId);
  }
}

// null when the rule gives no discount on this item (fixed price missing, or not lower than the reference).
function discountedPrice(rule: PricingRule, item: PricedItem): number | null {
  const base = item.referencePrice;
  let price: number | undefined;
  switch (rule.discountType) {
    case "percentage":
      // round(base × (1 − v/100)) to the nearest 100 FCFA, in integers (docs/commun/02 §6).
      price = Math.round((base * (100 - rule.value)) / (100 * ROUNDING_STEP)) * ROUNDING_STEP;
      break;
    case "amount":
      price = Math.max(0, base - rule.value);
      break;
    case "fixedPrice":
      price = (item.variantId !== null ? rule.fixedPrices[item.variantId] : undefined) ?? rule.fixedPrices[item.productId];
      break;
  }
  if (price === undefined || price >= base) return null;
  return Math.max(0, price);
}

// One discount per item: the active campaign of highest priority, then the lowest price (FO-05.2).
export function computeDisplayPrice(item: PricedItem, rules: readonly PricingRule[], now: Date): ComputedPrice {
  let best: { rule: PricingRule; price: number } | null = null;
  for (const rule of rules) {
    if (!isActive(rule, now) || !isTargeted(rule, item)) continue;
    const price = discountedPrice(rule, item);
    if (price === null) continue;
    if (!best || rule.priority > best.rule.priority || (rule.priority === best.rule.priority && price < best.price)) best = { rule, price };
  }
  return { referencePrice: item.referencePrice, displayPrice: best?.price ?? item.referencePrice, rule: best?.rule ?? null };
}

export function discountPercent(referencePrice: number, displayPrice: number): number | null {
  if (displayPrice >= referencePrice || referencePrice === 0) return null;
  return Math.round(((referencePrice - displayPrice) * 100) / referencePrice);
}
