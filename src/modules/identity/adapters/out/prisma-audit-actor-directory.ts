import type { AuditActor, AuditActorDirectory } from "@/modules/audit/ports/audit-actor-directory";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Answers the audit module's port: who the user identifiers of the journal are.
export class PrismaAuditActorDirectory implements AuditActorDirectory {
  constructor(private readonly client: TransactionClient) {}

  async list(): Promise<AuditActor[]> {
    return this.client.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" } });
  }
}
