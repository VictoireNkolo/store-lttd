import type { FacetCounts, FilterDefinitions, SortKey, StoreFilters, StoreIndexEntry } from "./storefront-types";

// Filtering, counting and sorting of the Store (docs/front-office/03 §1). Pure: the candidates already carry
// the displayed price computed by the server, so nothing here prices anything.

export type StoreCandidate = {
  entry: StoreIndexEntry;
  displayPrice: number;
  onSale: boolean;
  inStock: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  // Search rank; 0 without a search.
  relevance: number;
};

// A filter group, to leave it out when counting the options of that very group.
type Group = `category:${string}` | "brand" | "series" | "size" | "color" | "price" | "stock" | "promo" | "selection";

// AND between groups, OR within a group.
function matches(candidate: StoreCandidate, filters: StoreFilters, skip?: Group): boolean {
  const { entry } = candidate;
  for (const [typeSlug, chosen] of Object.entries(filters.categories)) {
    if (chosen.length === 0 || skip === `category:${typeSlug}`) continue;
    const owned = entry.categories[typeSlug] ?? [];
    if (!chosen.some((slug) => owned.includes(slug))) return false;
  }
  if (skip !== "brand" && filters.brands.length > 0 && !filters.brands.includes(entry.brand.slug)) return false;
  if (skip !== "series" && filters.series.length > 0 && !(entry.series && filters.series.includes(entry.series.slug))) return false;
  if (skip !== "size" && filters.sizes.length > 0 && !entry.variants.some((variant) => filters.sizes.includes(variant.size))) return false;
  if (skip !== "color" && filters.colors.length > 0 && !entry.colors.some((color) => filters.colors.includes(color.code))) return false;
  if (skip !== "price") {
    if (filters.priceMin !== null && candidate.displayPrice < filters.priceMin) return false;
    if (filters.priceMax !== null && candidate.displayPrice > filters.priceMax) return false;
  }
  if (skip !== "stock" && filters.inStock && !candidate.inStock) return false;
  if (skip !== "promo" && filters.onSale && !candidate.onSale) return false;
  if (skip !== "selection" && filters.selection) {
    if (filters.selection === "new" && !candidate.isNew) return false;
    if (filters.selection === "best-sellers" && !candidate.isBestSeller) return false;
    if (filters.selection === "staff-picks" && !entry.staffPick) return false;
  }
  return true;
}

export function applyFilters(candidates: readonly StoreCandidate[], filters: StoreFilters): StoreCandidate[] {
  return candidates.filter((candidate) => matches(candidate, filters));
}

function increment(counts: Record<string, number>, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

// Each option counts the products that would remain if it were chosen, given the other groups (FO-03.1).
export function facetCounts(candidates: readonly StoreCandidate[], filters: StoreFilters, definitions: FilterDefinitions): FacetCounts {
  const counts: FacetCounts = { categories: {}, brands: {}, series: {}, sizes: {}, colors: {}, inStock: 0, onSale: 0, priceBounds: null };

  for (const type of definitions.types) {
    const perType: Record<string, number> = {};
    for (const candidate of candidates) {
      if (!matches(candidate, filters, `category:${type.slug}`)) continue;
      for (const slug of candidate.entry.categories[type.slug] ?? []) increment(perType, slug);
    }
    counts.categories[type.slug] = perType;
  }
  for (const candidate of candidates) {
    const { entry } = candidate;
    if (matches(candidate, filters, "brand")) increment(counts.brands, entry.brand.slug);
    if (matches(candidate, filters, "series") && entry.series) increment(counts.series, entry.series.slug);
    if (matches(candidate, filters, "size")) for (const size of new Set(entry.variants.map((variant) => variant.size))) increment(counts.sizes, size);
    if (matches(candidate, filters, "color")) for (const color of entry.colors) increment(counts.colors, color.code);
    if (candidate.inStock && matches(candidate, filters, "stock")) counts.inStock += 1;
    if (candidate.onSale && matches(candidate, filters, "promo")) counts.onSale += 1;
    if (matches(candidate, filters, "price")) {
      const bounds = counts.priceBounds;
      counts.priceBounds = bounds
        ? { min: Math.min(bounds.min, candidate.displayPrice), max: Math.max(bounds.max, candidate.displayPrice) }
        : { min: candidate.displayPrice, max: candidate.displayPrice };
    }
  }
  return counts;
}

export function defaultSort(hasSearch: boolean): SortKey {
  return hasSearch ? "relevance" : "new";
}

export function sortCandidates(candidates: readonly StoreCandidate[], sort: SortKey): StoreCandidate[] {
  const newest = (a: StoreCandidate, b: StoreCandidate) => b.entry.addedAt.getTime() - a.entry.addedAt.getTime() || a.entry.position - b.entry.position;
  const compare: Record<SortKey, (a: StoreCandidate, b: StoreCandidate) => number> = {
    new: newest,
    "price-asc": (a, b) => a.displayPrice - b.displayPrice || newest(a, b),
    "price-desc": (a, b) => b.displayPrice - a.displayPrice || newest(a, b),
    relevance: (a, b) => b.relevance - a.relevance || newest(a, b),
  };
  return [...candidates].sort(compare[sort]);
}

export const STORE_PAGE_SIZE = 12;

// "Voir plus": page N shows the first N pages together (FO-03 §1), so the URL alone restores the list.
export function pageSlice<T>(items: readonly T[], page: number, pageSize: number = STORE_PAGE_SIZE): { items: T[]; hasMore: boolean } {
  const end = Math.max(1, page) * pageSize;
  return { items: items.slice(0, end), hasMore: items.length > end };
}
