import type { Redirect } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { RedirectOrigin, RedirectRepository, StoredRedirect } from "../../ports/redirect-repository";

function toDomain(row: Redirect): StoredRedirect {
  return { id: row.id, fromPath: row.fromPath, toPath: row.toPath, origin: row.origin, createdAt: row.createdAt };
}

export class PrismaRedirectRepository implements RedirectRepository {
  constructor(private readonly client: TransactionClient) {}

  async findByFromPath(fromPath: string): Promise<StoredRedirect | null> {
    const row = await this.client.redirect.findUnique({ where: { fromPath } });
    return row ? toDomain(row) : null;
  }

  async findById(id: string): Promise<StoredRedirect | null> {
    const row = await this.client.redirect.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async list(): Promise<StoredRedirect[]> {
    const rows = await this.client.redirect.findMany({ orderBy: [{ createdAt: "desc" }, { fromPath: "asc" }] });
    return rows.map(toDomain);
  }

  async upsert(redirect: { fromPath: string; toPath: string; origin: RedirectOrigin; createdBy: string | null }): Promise<void> {
    await this.client.redirect.upsert({
      where: { fromPath: redirect.fromPath },
      create: redirect,
      update: { toPath: redirect.toPath, origin: redirect.origin, createdBy: redirect.createdBy },
    });
  }

  async retarget(fromTarget: string, toTarget: string): Promise<void> {
    await this.client.redirect.updateMany({ where: { toPath: fromTarget }, data: { toPath: toTarget } });
  }

  async deleteByFromPath(fromPath: string): Promise<void> {
    await this.client.redirect.deleteMany({ where: { fromPath } });
  }

  async deleteById(id: string): Promise<void> {
    await this.client.redirect.deleteMany({ where: { id } });
  }
}
