import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { ConsentExpiryReader } from "../../ports/consent-expiry";

export class PrismaConsentExpiryReader implements ConsentExpiryReader {
  constructor(private readonly client: TransactionClient) {}

  countEndedBetween(from: Date, to: Date): Promise<number> {
    return this.client.ambassador.count({ where: { deletedAt: null, consentEndDate: { gte: from, lt: to } } });
  }

  countEndingBetween(from: Date, to: Date): Promise<number> {
    return this.client.ambassador.count({ where: { deletedAt: null, status: "published", consentEndDate: { gte: from, lt: to } } });
  }
}
