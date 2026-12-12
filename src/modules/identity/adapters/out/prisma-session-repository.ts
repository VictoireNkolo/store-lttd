import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { SessionRepository, StoredSession } from "../../ports/session-repository";

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly client: TransactionClient) {}

  async create(session: StoredSession): Promise<void> {
    await this.client.session.create({ data: session });
  }

  findById(id: string): Promise<StoredSession | null> {
    return this.client.session.findUnique({
      where: { id },
      select: { id: true, userId: true, expiresAt: true, lastActivityAt: true, ip: true, userAgent: true },
    });
  }

  async touch(id: string, at: Date): Promise<void> {
    await this.client.session.updateMany({ where: { id }, data: { lastActivityAt: at } });
  }

  async delete(id: string): Promise<void> {
    await this.client.session.deleteMany({ where: { id } });
  }

  async deleteAllForUser(userId: string, exceptId?: string): Promise<void> {
    await this.client.session.deleteMany({ where: { userId, ...(exceptId ? { id: { not: exceptId } } : {}) } });
  }
}
