// A bulk action goes through up to 100 items, each with its own checks and journal entry: the default transaction
// time of the database client is too short for it.
export const BULK_TRANSACTION_TIMEOUT_MS = 30_000;

export type TransactionOptions = { timeoutMs?: number };

export interface UnitOfWork<TransactionContext = unknown> {
  // `options` only changes the time allowed to this transaction; without it the default applies.
  run<T>(work: (context: TransactionContext) => Promise<T>, options?: TransactionOptions): Promise<T>;
}
