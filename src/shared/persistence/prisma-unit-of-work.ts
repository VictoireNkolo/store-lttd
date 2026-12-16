import type { PrismaClient } from "@prisma/client";
import type { TransactionOptions, UnitOfWork } from "@/shared/kernel/unit-of-work";
import type { TransactionClient } from "./prisma-client";

export class PrismaUnitOfWork implements UnitOfWork<TransactionClient> {
  constructor(private readonly client: PrismaClient) {}

  run<T>(work: (transaction: TransactionClient) => Promise<T>, options: TransactionOptions = {}): Promise<T> {
    return this.client.$transaction((transaction) => work(transaction), options.timeoutMs === undefined ? undefined : { timeout: options.timeoutMs, maxWait: options.timeoutMs });
  }
}
