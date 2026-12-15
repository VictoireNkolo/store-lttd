// Public ports of the catalog for the orders module: what a cart line refers to, and the stock moves of
// an order (docs/commun/02 §6, decision D2). The orders module never reads or writes the catalog tables.
export type OrderableVariant = {
  variantId: string;
  productId: string;
  productRef: string;
  productSlug: string;
  productName: string;
  brandName: string;
  colorName: string;
  size: string;
  stock: number;
  // Published, not deleted, publication date reached, product `available` and variant enabled.
  purchasable: boolean;
  mainMediaId: string | null;
};

export interface OrderCatalog {
  // Unknown variants are left out.
  variants(variantIds: readonly string[]): Promise<OrderableVariant[]>;
}

export type StockMove = { variantId: string; quantity: number };

export type StockShortage = { variantId: string; requested: number; available: number };

export interface StockLedger {
  // Atomic and conditional: nothing is decremented below 0. Returns the lines that could not be reserved;
  // the caller rolls its transaction back when there is any.
  reserve(moves: readonly StockMove[]): Promise<StockShortage[]>;
  release(moves: readonly StockMove[]): Promise<void>;
  // Shared lock on the variants until the end of the transaction: none can be deleted while an order on it is saved.
  holdVariants(variantIds: readonly string[]): Promise<void>;
}
