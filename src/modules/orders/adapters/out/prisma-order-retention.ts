import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { OrderRetention } from "../../ports/order-retention";

export class PrismaOrderRetention implements OrderRetention {
  constructor(private readonly client: TransactionClient) {}

  // The lines and the status history go with the order (cascade).
  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.order.deleteMany({ where: { createdAt: { lt: cutoff } } });
    return count;
  }
}
