import type { FulfillmentMode, Order, OrderStatus } from "../application/order";

export const ORDERS_PAGE_SIZE = 25;
export const ORDERS_EXPORT_LIMIT = 5_000;

// Columns the list of orders can be sorted by (BO-03.2): a white list, so an address cannot ask for another column.
export const ORDER_SORT_FIELDS = ["date", "reference", "customer", "total", "status"] as const;
export type OrderSortField = (typeof ORDER_SORT_FIELDS)[number];
export type OrderSort = { field: OrderSortField; direction: "asc" | "desc" };

export type OrderListFilter = {
  // null = every status.
  status: OrderStatus | null;
  // Reference or phone number, whatever its format (BO-09.5).
  search?: string;
  from?: Date;
  to?: Date;
  mode?: FulfillmentMode;
  minTotal?: number;
  maxTotal?: number;
  // Without a sort: the oldest first when listing the orders to confirm (BO-04.2), the most recent first otherwise.
  sort?: OrderSort;
  page: number;
};

export type OrderListItem = {
  id: string;
  reference: string;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  itemCount: number;
  total: number;
  deliveryFee: number | null;
  fulfillment: FulfillmentMode;
  status: OrderStatus;
};

export type OrderListPage = { items: OrderListItem[]; total: number; page: number; pageCount: number };

export type TopProduct = { productId: string; productRef: string; productName: string; quantity: number };

export type OrdersDashboard = {
  createdToday: number;
  createdLast7Days: number;
  toConfirm: number;
  // Totals of confirmed, preparing and delivered orders created in the period.
  confirmedRevenue: number;
  statusCounts: Record<OrderStatus, number>;
  // `submitted`, oldest first (BO-04.2).
  oldestToConfirm: OrderListItem[];
  topProducts: TopProduct[];
  expiringSoon: number;
};

export type DashboardPeriod = { dayStart: Date; weekStart: Date; periodStart: Date; topProductsSince: Date; expiringBefore: Date };

// Admin reads of the orders module (lists, detail, dashboard, export).
export interface OrderQueries {
  list(filter: OrderListFilter): Promise<OrderListPage>;
  exportRows(filter: Omit<OrderListFilter, "page">): Promise<OrderListItem[]>;
  detail(id: string): Promise<Order | null>;
  countToConfirm(): Promise<number>;
  // Orders created in the range, by the utm_source remembered at the landing.
  countBySource(range: { from: Date; to: Date }): Promise<{ source: string; orders: number }[]>;
  dashboard(period: DashboardPeriod): Promise<OrdersDashboard>;
}
