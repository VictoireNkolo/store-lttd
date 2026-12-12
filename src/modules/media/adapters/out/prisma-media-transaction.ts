import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { UnitOfWork } from "@/shared/kernel/unit-of-work";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { MediaRepository, MediaTransaction } from "../../ports/media-repository";
import { PrismaMediaRepository } from "./prisma-media-repository";

export class PrismaMediaTransaction implements MediaTransaction {
  // The journal adapter belongs to the audit module: the composition root tells how to build it on a transaction.
  constructor(
    private readonly unitOfWork: UnitOfWork<TransactionClient>,
    private readonly auditLogFor: (client: TransactionClient) => AuditLog,
  ) {}

  run<T>(work: (context: { media: MediaRepository; auditLog: AuditLog }) => Promise<T>): Promise<T> {
    return this.unitOfWork.run((client) => work({ media: new PrismaMediaRepository(client), auditLog: this.auditLogFor(client) }));
  }
}
