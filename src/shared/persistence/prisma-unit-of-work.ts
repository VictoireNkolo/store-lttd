import type { PrismaClient } from "@prisma/client";
import type { UnitOfWork } from "@/shared/kernel/unit-of-work";
import type { TransactionClient } from "./prisma-client";

export class PrismaUnitOfWork implements UnitOfWork<TransactionClient> {
  constructor(private readonly client: PrismaClient) {}

  run<T>(work: (transaction: TransactionClient) => Promise<T>): Promise<T> {
    return this.client.$transaction((transaction) => work(transaction));
  }
}
