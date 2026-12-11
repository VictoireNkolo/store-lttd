export interface UnitOfWork<TransactionContext = unknown> {
  run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T>;
}
