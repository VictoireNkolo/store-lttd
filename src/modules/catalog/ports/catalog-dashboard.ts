// Catalog figures of the admin dashboard (docs/back-office/04 §2-3).
export type StockAlert = { variantId: string; productId: string; productName: string; productRef: string; colorName: string; size: string; stock: number };

export type CatalogDashboard = {
  publishedProducts: number;
  seriesCount: number;
  categoryCount: number;
  // Enabled variants of products that are not archived nor deleted.
  soldOutVariants: number;
  lowStockVariants: number;
  // Sold out first, then the lowest stock.
  alerts: StockAlert[];
};

export interface CatalogDashboardQueries {
  summary(lowStockThreshold: number, alertLimit: number): Promise<CatalogDashboard>;
}
