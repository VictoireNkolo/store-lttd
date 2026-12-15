import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Orders keep the name of their zone (frozen), so a purged zone leaves them intact.
export class PrismaDeliveryTrash implements TrashSource {
  readonly name = "delivery";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.deliveryZone.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
