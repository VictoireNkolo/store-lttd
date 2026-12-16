import { Prisma, type PrismaClient } from "@prisma/client";
import type { TransactionOptions, UnitOfWork } from "@/shared/kernel/unit-of-work";
import type { TransactionClient } from "./prisma-client";

// A transaction that PostgreSQL aborts on a deadlock (40P01) or a serialization failure (40001) did nothing: it is
// run again from the start. Two saves that lock the same rows in different orders (two media fields swapped between
// two brands) end up both committed instead of one failing.
const MAX_ATTEMPTS = 3;
const RETRYABLE_SQL_STATES = ["40P01", "40001"];

export function isRetryableTransactionError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  // P2034: write conflict or deadlock on a Prisma query; P2010: a raw query failed, with the SQL state in `meta.code`.
  if (error.code === "P2034") return true;
  const sqlState = typeof error.meta?.code === "string" ? error.meta.code : null;
  return (sqlState !== null && RETRYABLE_SQL_STATES.includes(sqlState)) || RETRYABLE_SQL_STATES.some((state) => error.message.includes(`Code: \`${state}\``));
}

export class PrismaUnitOfWork implements UnitOfWork<TransactionClient> {
  constructor(private readonly client: PrismaClient) {}

  async run<T>(work: (transaction: TransactionClient) => Promise<T>, options: TransactionOptions = {}): Promise<T> {
    const settings = options.timeoutMs === undefined ? undefined : { timeout: options.timeoutMs, maxWait: options.timeoutMs };
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.client.$transaction((transaction) => work(transaction), settings);
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS || !isRetryableTransactionError(error)) throw error;
      }
    }
  }
}
