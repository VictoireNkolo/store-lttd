import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { OrderedVariants } from "../../ports/ordered-variants";

export class PrismaOrderedVariants implements OrderedVariants {
  constructor(private readonly client: TransactionClient) {}

  async ordersReferencing(variantId: string): Promise<number> {
    return this.client.order.count({ where: { lines: { some: { variantId } } } });
  }
}
