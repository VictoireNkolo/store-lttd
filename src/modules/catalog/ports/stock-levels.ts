// Right-hand port of the catalog: what a stock alert says about a variant, read in the transaction of the change.
export type StockLevel = {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  stock: number;
  enabled: boolean;
  // Null: the threshold of Paramètres > Commerce applies.
  productThreshold: number | null;
};

export interface StockLevels {
  of(variantIds: readonly string[]): Promise<StockLevel[]>;
}
