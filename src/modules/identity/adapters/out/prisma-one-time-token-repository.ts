import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { OneTimeTokenRepository, StoredOneTimeToken } from "../../ports/one-time-token-repository";

export class PrismaOneTimeTokenRepository implements OneTimeTokenRepository {
  constructor(private readonly client: TransactionClient) {}

  async create(token: Omit<StoredOneTimeToken, "id" | "usedAt">): Promise<void> {
    await this.client.oneTimeToken.create({ data: token });
  }

  findByHash(tokenHash: string): Promise<StoredOneTimeToken | null> {
    return this.client.oneTimeToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, purpose: true, tokenHash: true, expiresAt: true, usedAt: true },
    });
  }

  async markUsed(id: string, at: Date): Promise<void> {
    await this.client.oneTimeToken.update({ where: { id }, data: { usedAt: at } });
  }
}
