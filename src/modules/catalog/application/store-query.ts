import type { SelectionKey, SortKey, StoreFilters, StoreQuery } from "./storefront-types";

// The whole state of the Store lives in the URL (docs/front-office/03 §1):
// ?public=hommes,femmes&article=t-shirts&serie=bandeau&taille=M&couleur=noir&prix=0-15000&stock=1&promo=1&tri=prix-asc&q=hoodie
type Params = Record<string, string | string[] | undefined>;

const KEYS = { brands: "marque", series: "serie", sizes: "taille", colors: "couleur", price: "prix", inStock: "stock", onSale: "promo", sort: "tri", search: "q", page: "page", selection: "selection" } as const;
// A category type can not take one of these names as a slug: the URL would be ambiguous.
export const RESERVED_QUERY_KEYS: readonly string[] = Object.values(KEYS);

const SORT_PARAMS: Record<string, SortKey> = { nouveautes: "new", "prix-asc": "price-asc", "prix-desc": "price-desc", pertinence: "relevance" };
const SORT_NAMES: Record<SortKey, string> = { new: "nouveautes", "price-asc": "prix-asc", "price-desc": "prix-desc", relevance: "pertinence" };
const SELECTION_PARAMS: Record<string, SelectionKey> = { nouveautes: "new", "best-sellers": "best-sellers", "coups-de-coeur": "staff-picks" };
const SELECTION_NAMES: Record<SelectionKey, string> = { new: "nouveautes", "best-sellers": "best-sellers", "staff-picks": "coups-de-coeur" };

export const MAX_SEARCH_LENGTH = 80;

export const EMPTY_FILTERS: StoreFilters = { categories: {}, brands: [], series: [], sizes: [], colors: [], priceMin: null, priceMax: null, inStock: false, onSale: false, selection: null };

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function list(value: string | string[] | undefined): string[] {
  return [...new Set(first(value).split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 30);
}

function amount(value: string | undefined): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  return Number(value);
}

export function parseStoreQuery(params: Params, categoryTypeSlugs: readonly string[]): StoreQuery {
  const [min, max] = first(params[KEYS.price]).split("-");
  const page = Number(first(params[KEYS.page]));
  const categories: Record<string, string[]> = {};
  for (const slug of categoryTypeSlugs) {
    if (RESERVED_QUERY_KEYS.includes(slug)) continue;
    const chosen = list(params[slug]);
    if (chosen.length > 0) categories[slug] = chosen;
  }
  return {
    categories,
    brands: list(params[KEYS.brands]),
    series: list(params[KEYS.series]),
    sizes: list(params[KEYS.sizes]),
    colors: list(params[KEYS.colors]),
    priceMin: amount(min),
    priceMax: amount(max),
    inStock: first(params[KEYS.inStock]) === "1",
    onSale: first(params[KEYS.onSale]) === "1",
    selection: SELECTION_PARAMS[first(params[KEYS.selection])] ?? null,
    search: first(params[KEYS.search]).trim().slice(0, MAX_SEARCH_LENGTH),
    sort: SORT_PARAMS[first(params[KEYS.sort])] ?? null,
    page: Number.isInteger(page) && page >= 1 && page <= 200 ? page : 1,
  };
}

// Only what differs from the defaults is written, so shared links stay short.
export function toSearchParams(query: StoreQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const [typeSlug, chosen] of Object.entries(query.categories)) if (chosen.length > 0) params.set(typeSlug, chosen.join(","));
  if (query.brands.length > 0) params.set(KEYS.brands, query.brands.join(","));
  if (query.series.length > 0) params.set(KEYS.series, query.series.join(","));
  if (query.sizes.length > 0) params.set(KEYS.sizes, query.sizes.join(","));
  if (query.colors.length > 0) params.set(KEYS.colors, query.colors.join(","));
  if (query.priceMin !== null || query.priceMax !== null) params.set(KEYS.price, `${query.priceMin ?? ""}-${query.priceMax ?? ""}`);
  if (query.inStock) params.set(KEYS.inStock, "1");
  if (query.onSale) params.set(KEYS.onSale, "1");
  if (query.selection) params.set(KEYS.selection, SELECTION_NAMES[query.selection]);
  if (query.search) params.set(KEYS.search, query.search);
  if (query.sort) params.set(KEYS.sort, SORT_NAMES[query.sort]);
  if (query.page > 1) params.set(KEYS.page, String(query.page));
  return params;
}

export function countActiveFilters(query: StoreQuery): number {
  return (
    Object.values(query.categories).reduce((total, chosen) => total + chosen.length, 0) +
    query.brands.length +
    query.series.length +
    query.sizes.length +
    query.colors.length +
    (query.priceMin !== null || query.priceMax !== null ? 1 : 0) +
    (query.inStock ? 1 : 0) +
    (query.onSale ? 1 : 0) +
    (query.selection ? 1 : 0)
  );
}

// Filters imposed by the page (category page, series page, brand page): the visitor can not remove them.
export type LockedFilter = { kind: "category"; typeSlug: string; slug: string } | { kind: "series"; slug: string } | { kind: "brand"; slug: string };

// The query without what the page imposes, to write in the URL (the page applies it again).
export function withoutLock(query: StoreQuery, lock: LockedFilter | null): StoreQuery {
  if (!lock) return query;
  if (lock.kind === "category") {
    const { [lock.typeSlug]: _imposed, ...categories } = query.categories;
    return { ...query, categories };
  }
  return lock.kind === "series" ? { ...query, series: [] } : { ...query, brands: [] };
}

export function applyLock(query: StoreQuery, lock: LockedFilter | null): StoreQuery {
  if (!lock) return query;
  if (lock.kind === "category") return { ...query, categories: { ...query.categories, [lock.typeSlug]: [lock.slug] } };
  if (lock.kind === "series") return { ...query, series: [lock.slug] };
  return { ...query, brands: [lock.slug] };
}
