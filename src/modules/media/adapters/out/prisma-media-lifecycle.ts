import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { MediaLifecycle, MediaLifecycleState } from "../../ports/media-lifecycle";

export class PrismaMediaLifecycle implements MediaLifecycle {
  constructor(private readonly client: TransactionClient) {}

  async page(afterId: string | null, limit: number): Promise<MediaLifecycleState[]> {
    const rows = await this.client.media.findMany({
      where: afterId ? { id: { gt: afterId } } : {},
      orderBy: { id: "asc" },
      take: limit,
      select: { id: true, lastSeenUsedAt: true, orphanedSince: true },
    });
    return rows.map((row) => ({ id: row.id, seenUsed: row.lastSeenUsedAt !== null, orphanedSince: row.orphanedSince }));
  }

  async markUsed(ids: string[], at: Date): Promise<void> {
    await this.client.media.updateMany({ where: { id: { in: ids } }, data: { lastSeenUsedAt: at, orphanedSince: null } });
  }

  async markOrphaned(ids: string[], at: Date): Promise<void> {
    await this.client.media.updateMany({ where: { id: { in: ids }, orphanedSince: null }, data: { orphanedSince: at } });
  }
}
