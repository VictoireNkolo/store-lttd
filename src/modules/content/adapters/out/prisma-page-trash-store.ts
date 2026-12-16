import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Page } from "../../application/page";
import type { PageTrash } from "../../ports/page-trash";
import { restoredPageStatus } from "../../application/page-trash";
import { toDomain } from "./prisma-page-repository";

// The pages in logical deletion (BO-03.4). Deleting archived the page and kept its status: it comes back with it.
export class PrismaPageTrashStore implements PageTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<Page>[]> {
    const rows = await this.client.page.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toDomain(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Page> | null> {
    const row = await this.client.page.findFirst({ where: { id, deletedAt: { not: null } } });
    return row ? { record: toDomain(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    const row = await this.client.page.findUniqueOrThrow({ where: { id } });
    const status = restoredPageStatus(toDomain(row), options.asHidden);
    await this.client.page.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, status, statusBeforeDeletion: null } });
  }
}
