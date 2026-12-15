import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

export class PrismaPartnerTrash implements TrashSource {
  readonly name = "partners";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.partner.findMany({ where: { deletedAt: { lt: cutoff } }, select: { id: true, logoDarkId: true, logoLightId: true } });
    const { count } = await this.client.partner.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(rows.flatMap((row) => uniqueIds(row.logoDarkId, row.logoLightId))) };
  }
}
