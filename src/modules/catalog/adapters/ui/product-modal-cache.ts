import type { ProductDetailView } from "../../application/storefront-types";

// Products already read in this visit: opening one a second time, or the one the server rendered for a direct
// address, needs no request. Prices in it come from the server and are refreshed with the page.
export const productModalCache = new Map<string, ProductDetailView>();
