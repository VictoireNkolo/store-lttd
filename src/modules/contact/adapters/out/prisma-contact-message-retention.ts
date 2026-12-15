import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { ContactMessageRetention } from "../../ports/contact-message-retention";

export class PrismaContactMessageRetention implements ContactMessageRetention {
  constructor(private readonly client: TransactionClient) {}

  async deleteReceivedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.contactMessage.deleteMany({ where: { createdAt: { lt: cutoff } } });
    return count;
  }
}
