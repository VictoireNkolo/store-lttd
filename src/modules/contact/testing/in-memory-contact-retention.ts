import type { ContactMessageRetention } from "../ports/contact-message-retention";

export class InMemoryContactMessageRetention implements ContactMessageRetention {
  constructor(public receivedAt: Date[]) {}
  async deleteReceivedBefore(cutoff: Date): Promise<number> {
    const before = this.receivedAt.length;
    this.receivedAt = this.receivedAt.filter((date) => date >= cutoff);
    return before - this.receivedAt.length;
  }
}
