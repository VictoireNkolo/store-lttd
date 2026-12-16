import type { Prisma, PrismaClient } from "@prisma/client";
import { ORDER_STATUSES, type Order, type OrderStatus } from "../../application/order";
import { phoneSearchDigits } from "../../application/phone";
import {
  ORDERS_EXPORT_LIMIT,
  ORDERS_PAGE_SIZE,
  type DashboardPeriod,
  type OrderListFilter,
  type OrderListItem,
  type OrderListPage,
  type OrderQueries,
  type OrderSort,
  type OrdersDashboard,
} from "../../ports/order-queries";
import { ORDER_WITH_DETAILS, toDomain } from "./prisma-order-repository";

const LIST_SELECT = {
  id: true,
  reference: true,
  createdAt: true,
  customerName: true,
  customerPhone: true,
  total: true,
  deliveryFee: true,
  fulfillment: true,
  status: true,
  lines: { select: { quantity: true } },
} as const satisfies Prisma.OrderSelect;

type ListRow = Prisma.OrderGetPayload<{ select: typeof LIST_SELECT }>;

const REVENUE_STATUSES: OrderStatus[] = ["confirmed", "preparing", "delivered"];

function toListItem(row: ListRow): OrderListItem {
  return {
    id: row.id,
    reference: row.reference,
    createdAt: row.createdAt,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    itemCount: row.lines.reduce((sum, line) => sum + line.quantity, 0),
    total: row.total,
    deliveryFee: row.deliveryFee,
    fulfillment: row.fulfillment,
    status: row.status,
  };
}

const SORT_COLUMN = { date: "createdAt", reference: "reference", customer: "customerName", total: "total", status: "status" } as const;

// A second key keeps the pages stable when many orders share the sorted value.
function orderByOf(filter: Pick<OrderListFilter, "status" | "sort">): Prisma.OrderOrderByWithRelationInput[] {
  // "À confirmer" lists the oldest first (BO-04.2); the other lists the most recent first.
  const sort: OrderSort = filter.sort ?? { field: "date", direction: filter.status === "submitted" ? "asc" : "desc" };
  return [{ [SORT_COLUMN[sort.field]]: sort.direction }, { id: "asc" }];
}

function whereOf(filter: Omit<OrderListFilter, "page">): Prisma.OrderWhereInput {
  const and: Prisma.OrderWhereInput[] = [];
  if (filter.status) and.push({ status: filter.status });
  if (filter.mode) and.push({ fulfillment: filter.mode });
  if (filter.from) and.push({ createdAt: { gte: filter.from } });
  if (filter.to) and.push({ createdAt: { lt: filter.to } });
  if (filter.minTotal !== undefined) and.push({ total: { gte: filter.minTotal } });
  if (filter.maxTotal !== undefined) and.push({ total: { lte: filter.maxTotal } });
  const search = filter.search?.trim();
  if (search) {
    const digits = phoneSearchDigits(search);
    and.push({
      OR: [
        { reference: { contains: search, mode: "insensitive" } },
        { customerName: { contains: search, mode: "insensitive" } },
        ...(digits ? [{ customerPhone: { contains: digits } }] : []),
      ],
    });
  }
  return { AND: and };
}

export class PrismaOrderQueries implements OrderQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async list(filter: OrderListFilter): Promise<OrderListPage> {
    const where = whereOf(filter);
    const orderBy = orderByOf(filter);
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, select: LIST_SELECT, orderBy, skip: (filter.page - 1) * ORDERS_PAGE_SIZE, take: ORDERS_PAGE_SIZE }),
      this.prisma.order.count({ where }),
    ]);
    return { items: rows.map(toListItem), total, page: filter.page, pageCount: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) };
  }

  async exportRows(filter: Omit<OrderListFilter, "page">): Promise<OrderListItem[]> {
    const rows = await this.prisma.order.findMany({ where: whereOf(filter), select: LIST_SELECT, orderBy: { createdAt: "desc" }, take: ORDERS_EXPORT_LIMIT });
    return rows.map(toListItem);
  }

  async detail(id: string): Promise<Order | null> {
    const row = await this.prisma.order.findUnique({ where: { id }, include: ORDER_WITH_DETAILS });
    return row ? toDomain(row) : null;
  }

  countToConfirm(): Promise<number> {
    return this.prisma.order.count({ where: { status: "submitted" } });
  }

  // Transmitted orders by utm_source remembered at the landing (statistics of the social module, BO-08 §4).
  async countBySource(range: { from: Date; to: Date }): Promise<{ source: string; orders: number }[]> {
    return this.prisma.$queryRaw<{ source: string; orders: number }[]>`
      SELECT lower("utmSource"->>'utm_source') AS source, count(*)::int AS orders
      FROM "Order"
      WHERE "utmSource"->>'utm_source' IS NOT NULL AND "utmSource"->>'utm_source' <> '' AND "createdAt" BETWEEN ${range.from} AND ${range.to}
      GROUP BY 1 ORDER BY 2 DESC`;
  }

  async dashboard(period: DashboardPeriod): Promise<OrdersDashboard> {
    const [createdToday, createdLast7Days, toConfirm, revenue, byStatus, oldest, top, expiringSoon] = await Promise.all([
      this.prisma.order.count({ where: { createdAt: { gte: period.dayStart } } }),
      this.prisma.order.count({ where: { createdAt: { gte: period.weekStart } } }),
      this.prisma.order.count({ where: { status: "submitted" } }),
      this.prisma.order.aggregate({ where: { status: { in: REVENUE_STATUSES }, createdAt: { gte: period.periodStart } }, _sum: { total: true } }),
      this.prisma.order.groupBy({ by: ["status"], where: { createdAt: { gte: period.periodStart } }, _count: { _all: true } }),
      this.prisma.order.findMany({ where: { status: "submitted" }, select: LIST_SELECT, orderBy: { createdAt: "asc" }, take: 5 }),
      this.prisma.orderLine.groupBy({
        by: ["productId", "productRef", "productName"],
        where: { order: { status: { in: REVENUE_STATUSES }, createdAt: { gte: period.topProductsSince } } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      this.prisma.order.count({ where: { status: "submitted", createdAt: { lt: period.expiringBefore } } }),
    ]);
    const statusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<OrderStatus, number>;
    for (const row of byStatus) statusCounts[row.status] = row._count._all;
    return {
      createdToday,
      createdLast7Days,
      toConfirm,
      confirmedRevenue: revenue._sum.total ?? 0,
      statusCounts,
      oldestToConfirm: oldest.map(toListItem),
      topProducts: top.map((row) => ({ productId: row.productId, productRef: row.productRef, productName: row.productName, quantity: row._sum.quantity ?? 0 })),
      expiringSoon,
    };
  }
}
