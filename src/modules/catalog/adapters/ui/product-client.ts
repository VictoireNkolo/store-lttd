import type { ProductDetailView, SuggestionView } from "../../application/storefront-types";

// Browser side of the storefront read API. The only place that knows these addresses; components receive
// a fetcher, so that tests inject a fake one and never touch the network.
export type ProductFetcher = (slug: string, signal?: AbortSignal) => Promise<ProductDetailView | null>;
export type SuggestionFetcher = (term: string, signal?: AbortSignal) => Promise<SuggestionView[]>;
type FetchLike = (input: string, init?: { signal?: AbortSignal }) => Promise<Pick<Response, "ok" | "status" | "json">>;

export function createProductFetcher(request: FetchLike = (input, init) => fetch(input, init)): ProductFetcher {
  return async (slug, signal) => {
    const response = await request(`/api/products/${encodeURIComponent(slug)}`, { signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Product request failed with status ${response.status}.`);
    return (await response.json()) as ProductDetailView;
  };
}

export function createSuggestionFetcher(request: FetchLike = (input, init) => fetch(input, init)): SuggestionFetcher {
  return async (term, signal) => {
    const response = await request(`/api/search/suggestions?q=${encodeURIComponent(term)}`, { signal });
    if (!response.ok) throw new Error(`Suggestion request failed with status ${response.status}.`);
    return ((await response.json()) as { suggestions: SuggestionView[] }).suggestions;
  };
}

export const fetchProduct = createProductFetcher();
export const fetchSuggestions = createSuggestionFetcher();
