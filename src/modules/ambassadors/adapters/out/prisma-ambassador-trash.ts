import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// The consent document is a media: it is purged with the other orphan media once nothing references it.
export class PrismaAmbassadorTrash implements TrashSource {
  readonly name = "ambassadors";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.ambassador.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
