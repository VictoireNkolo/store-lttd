import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { CredentialRetention } from "../../ports/credential-retention";

export class PrismaCredentialRetention implements CredentialRetention {
  constructor(private readonly client: TransactionClient) {}

  async deleteExpiredSessions({ now, idleBefore }: { now: Date; idleBefore: Date }): Promise<number> {
    const { count } = await this.client.session.deleteMany({ where: { OR: [{ expiresAt: { lte: now } }, { lastActivityAt: { lt: idleBefore } }] } });
    return count;
  }

  async deleteSpentTokens(now: Date): Promise<number> {
    const { count } = await this.client.oneTimeToken.deleteMany({ where: { OR: [{ expiresAt: { lte: now } }, { usedAt: { not: null } }] } });
    return count;
  }
}
