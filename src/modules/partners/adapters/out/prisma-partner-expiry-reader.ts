import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { PartnerExpiryReader } from "../../ports/partner-expiry";

export class PrismaPartnerExpiryReader implements PartnerExpiryReader {
  constructor(private readonly client: TransactionClient) {}

  countEndedBetween(from: Date, to: Date): Promise<number> {
    return this.client.partner.count({ where: { deletedAt: null, endsAt: { gte: from, lt: to } } });
  }
}
