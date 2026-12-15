import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

export class PrismaAwardTrash implements TrashSource {
  readonly name = "rewards";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.award.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
