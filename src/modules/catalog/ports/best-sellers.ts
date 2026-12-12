// Ranking of the products by confirmed orders, for the automatic best-sellers mode (decision D7).
// Public port implemented by the orders module; until it exists the manual flags apply.
export interface BestSellerRanking {
  // Product identifiers, best first, over the last `days` days.
  topProductIds(days: number, limit: number): Promise<string[]>;
}

export const NO_BEST_SELLER_RANKING: BestSellerRanking = { topProductIds: async () => [] };
