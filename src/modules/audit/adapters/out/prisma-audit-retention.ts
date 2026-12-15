import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { AuditRetention } from "../../ports/audit-retention";

export class PrismaAuditRetention implements AuditRetention {
  constructor(private readonly client: TransactionClient) {}

  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.auditLogEntry.deleteMany({ where: { createdAt: { lt: cutoff } } });
    return count;
  }
}
