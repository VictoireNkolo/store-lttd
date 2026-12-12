import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { redactSensitive, type AuditEntry } from "../../application/audit-entry";
import type { AuditCountFilter, AuditLog } from "../../ports/audit-log";

export class PrismaAuditLog implements AuditLog {
  constructor(private readonly client: TransactionClient) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.client.auditLogEntry.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        module: entry.module,
        entityType: entry.entityType ?? null,
        entityId: entry.entityId ?? null,
        before: toJson(redactSensitive(entry.before)),
        after: toJson(redactSensitive(entry.after)),
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
      },
    });
  }

  count(filter: AuditCountFilter): Promise<number> {
    return this.client.auditLogEntry.count({
      where: { action: filter.action, ip: filter.ip, createdAt: { gte: filter.since } },
    });
  }
}

function toJson(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
  return value as Prisma.InputJsonValue | undefined;
}
