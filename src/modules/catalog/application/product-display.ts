import type { ProductBadge, StockState, StoreIndexEntry, StoreVariant } from "./storefront-types";

// What the visitor reads from a product's state (docs/front-office/03 §5, 04 §2). Pure rules.

const DAY_MS = 24 * 60 * 60 * 1000;

export function stockState(stock: number, lowStockThreshold: number): StockState {
  if (stock <= 0) return "out";
  return stock <= lowStockThreshold ? "low" : "in";
}

export function thresholdFor(entry: Pick<StoreIndexEntry, "lowStockThreshold">, defaultThreshold: number): number {
  return entry.lowStockThreshold ?? defaultThreshold;
}

// A color whose sizes are all sold out stays visible (its photos can be consulted) but is struck through.
export function colorState(variants: readonly StoreVariant[], colorId: string, threshold: number): StockState {
  const stocks = variants.filter((variant) => variant.colorId === colorId).map((variant) => variant.stock);
  if (stocks.every((stock) => stock <= 0)) return "out";
  return stocks.some((stock) => stockState(stock, threshold) === "in") ? "in" : "low";
}

export function isNewProduct(entry: Pick<StoreIndexEntry, "newOverride" | "addedAt">, now: Date, newDays: number): boolean {
  if (entry.newOverride === "yes") return true;
  if (entry.newOverride === "no") return false;
  return now.getTime() - entry.addedAt.getTime() <= newDays * DAY_MS;
}

export function isOrderable(entry: Pick<StoreIndexEntry, "availability" | "variants">): boolean {
  return entry.availability === "available" && entry.variants.some((variant) => variant.stock > 0);
}

export function isSoldOut(entry: Pick<StoreIndexEntry, "availability" | "variants">): boolean {
  return entry.availability === "unavailable" || (entry.availability === "available" && entry.variants.every((variant) => variant.stock <= 0));
}

type BadgeFacts = { isNew: boolean; isBestSeller: boolean };

// Campaign badges ("-30 %") belong to the price; these are the product's own badges.
export function badgesFor(entry: StoreIndexEntry, facts: BadgeFacts): ProductBadge[] {
  const badges: ProductBadge[] = [];
  if (entry.availability === "comingSoon") badges.push("comingSoon");
  else if (isSoldOut(entry)) badges.push("soldOut");
  if (facts.isNew) badges.push("new");
  if (entry.staffPick) badges.push("staffPick");
  if (facts.isBestSeller) badges.push("bestSeller");
  return badges;
}

// Manual flag, or the ranking of confirmed orders in automatic mode (D7); the flag remains the fallback
// as long as the ranking is empty.
export function bestSellerIds(entries: readonly StoreIndexEntry[], mode: "manual" | "automatic", ranking: readonly string[]): Set<string> {
  if (mode === "automatic" && ranking.length > 0) return new Set(ranking);
  return new Set(entries.filter((entry) => entry.bestSeller).map((entry) => entry.id));
}

// Sizes in the order of the product's grid, then any other size.
export function orderSizes(sizes: readonly string[], chartOrder: readonly string[]): string[] {
  const unique = [...new Set(sizes)];
  const rank = (size: string) => {
    const index = chartOrder.indexOf(size);
    return index === -1 ? chartOrder.length : index;
  };
  return unique.sort((a, b) => rank(a) - rank(b));
}
