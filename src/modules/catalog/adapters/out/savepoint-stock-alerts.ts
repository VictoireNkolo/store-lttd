import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { logger } from "@/shared/logging/logger";
import type { StockMove } from "../../ports/orderable-variants";
import type { StockAlertReporter, StockBefore } from "../../application/stock-alerts";

// The stock alerts never cost an order or a stock change: reading the levels, the threshold and notifying run in a
// savepoint of the producer's transaction; if anything fails, only the savepoint is rolled back and the failure is logged.
export class SavepointStockAlerts implements StockAlertReporter {
  constructor(
    private readonly client: TransactionClient,
    private readonly inner: StockAlertReporter,
  ) {}

  afterChange(previous: readonly StockBefore[]): Promise<void> {
    return this.isolated(() => this.inner.afterChange(previous));
  }

  afterTaken(moves: readonly StockMove[]): Promise<void> {
    return this.isolated(() => this.inner.afterTaken(moves));
  }

  private async isolated(work: () => Promise<void>): Promise<void> {
    await this.client.$executeRaw`SAVEPOINT stock_alerts`;
    try {
      await work();
      await this.client.$executeRaw`RELEASE SAVEPOINT stock_alerts`;
    } catch (error) {
      await this.client.$executeRaw`ROLLBACK TO SAVEPOINT stock_alerts`;
      logger.error({ err: error }, "stock alerts failed: the producer's transaction goes on");
    }
  }
}
