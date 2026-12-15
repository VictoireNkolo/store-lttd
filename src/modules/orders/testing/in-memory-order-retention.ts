import type { OrderRetention } from "../ports/order-retention";

export class InMemoryOrderRetention implements OrderRetention {
  constructor(public createdAt: Date[]) {}

  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const before = this.createdAt.length;
    this.createdAt = this.createdAt.filter((date) => date >= cutoff);
    return before - this.createdAt.length;
  }
}
