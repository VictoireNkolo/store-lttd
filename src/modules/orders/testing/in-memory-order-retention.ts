import type { OrderRetention } from "../ports/order-retention";

export type StoredOrder = { createdAt: Date; anonymizedAt: Date | null };

export class InMemoryOrderRetention implements OrderRetention {
  constructor(public orders: StoredOrder[]) {}
  async anonymizeCreatedBefore(cutoff: Date, at: Date): Promise<number> {
    const concerned = this.orders.filter((order) => order.createdAt < cutoff && order.anonymizedAt === null);
    for (const order of concerned) order.anonymizedAt = at;
    return concerned.length;
  }
}
