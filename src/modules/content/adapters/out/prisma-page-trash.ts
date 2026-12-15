import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Trashed pages are deleted with their publication versions (cascade).
export class PrismaPageTrash implements TrashSource {
  readonly name = "pages";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.page.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
