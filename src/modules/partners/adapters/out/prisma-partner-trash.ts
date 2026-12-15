import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

export class PrismaPartnerTrash implements TrashSource {
  readonly name = "partners";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.partner.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
