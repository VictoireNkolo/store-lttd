import { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { ANONYMIZED_CUSTOMER_NAME, type OrderRetention } from "../../ports/order-retention";

// Meant to run in one transaction (the history notes and the order are anonymized together).
export class PrismaOrderRetention implements OrderRetention {
  constructor(private readonly client: TransactionClient) {}

  async anonymizeCreatedBefore(cutoff: Date, at: Date): Promise<number> {
    const concerned = { createdAt: { lt: cutoff }, anonymizedAt: null };
    // Free notes of the history may quote the customer.
    await this.client.orderStatusHistory.updateMany({ where: { order: concerned, note: { not: null } }, data: { note: null } });
    const { count } = await this.client.order.updateMany({
      where: concerned,
      data: {
        customerName: ANONYMIZED_CUSTOMER_NAME,
        customerPhone: "",
        customerEmail: null,
        address: "",
        customerNote: "",
        internalNote: "",
        whatsAppMessage: "",
        utmSource: Prisma.DbNull,
        anonymizedAt: at,
      },
    });
    return count;
  }
}
