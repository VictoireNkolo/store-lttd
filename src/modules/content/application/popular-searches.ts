// Popular searches shown in the storefront search before the visitor types (docs/front-office/01 §Recherche).
export const POPULAR_SEARCH_MAX = 8;
export const POPULAR_SEARCH_MAX_LENGTH = 40;

export type PopularSearchRecord = { id: string; term: string; position: number };
export type PopularSearchInput = { term: string };

export function normalizeSearchTerm(term: string): string {
  return term.replace(/\s+/g, " ").trim();
}

// Two terms with the same key are duplicates: case, accents and spacing do not matter.
export function searchTermKey(term: string): string {
  return normalizeSearchTerm(term)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
