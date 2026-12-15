import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Availability probe of the database for /api/health: one trivial query, no data read.
export class PrismaDatabaseProbe {
  constructor(private readonly client: TransactionClient) {}

  ping(): Promise<unknown> {
    return this.client.$queryRaw`SELECT 1`;
  }
}
