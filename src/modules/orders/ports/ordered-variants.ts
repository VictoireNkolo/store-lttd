// Public port of the orders module for the catalog: before a variant is deleted, the catalog asks whether orders
// still reference it. An order keeps its frozen prices and labels either way (docs/commun/02 §4).
export interface OrderedVariants {
  // Number of orders, whatever their status, with a line on this variant.
  ordersReferencing(variantId: string): Promise<number>;
}
