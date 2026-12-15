import type { AuditRetention } from "../ports/audit-retention";

export class InMemoryAuditRetention implements AuditRetention {
  constructor(public createdAt: Date[]) {}
  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const before = this.createdAt.length;
    this.createdAt = this.createdAt.filter((date) => date >= cutoff);
    return before - this.createdAt.length;
  }
}
