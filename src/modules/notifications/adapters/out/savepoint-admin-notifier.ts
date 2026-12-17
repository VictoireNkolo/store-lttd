import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { logger } from "@/shared/logging/logger";
import type { AdminNotificationRequest, AdminNotifier } from "../../ports/admin-notifier";

// A notification never costs the producer its work (an order, a stock change): it runs inside a savepoint of the
// producer's transaction; if it fails, only the savepoint is rolled back and the failure is logged.
export class SavepointAdminNotifier implements AdminNotifier {
  constructor(
    private readonly client: TransactionClient,
    private readonly inner: AdminNotifier,
  ) {}

  async notify(request: AdminNotificationRequest): Promise<void> {
    await this.client.$executeRaw`SAVEPOINT admin_notification`;
    try {
      await this.inner.notify(request);
      await this.client.$executeRaw`RELEASE SAVEPOINT admin_notification`;
    } catch (error) {
      await this.client.$executeRaw`ROLLBACK TO SAVEPOINT admin_notification`;
      logger.error({ err: error, kind: request.kind, subjectKey: request.subjectKey }, "admin notification failed: the producer's transaction goes on");
    }
  }
}
