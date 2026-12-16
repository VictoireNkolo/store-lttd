import { MESSAGES_PAGE_SIZE, type ContactMessage, type ContactMessageFilter, type ContactMessageStatus, type MessagePage, type NewContactMessage } from "../application/contact-message";
import { sortItems } from "@/shared/kernel/sorting";
import type { ContactMessageRepository } from "../ports/contact-message-repository";
import type { ContactNotifier } from "../ports/contact-notifier";

export class InMemoryContactMessageRepository implements ContactMessageRepository {
  readonly messages: ContactMessage[] = [];
  private readonly counters = new Map<string, number>();
  now: Date = new Date("2026-12-12T10:00:00Z");

  async nextSequence(day: string): Promise<number> {
    const next = (this.counters.get(day) ?? 0) + 1;
    this.counters.set(day, next);
    return next;
  }

  async create(input: NewContactMessage): Promise<ContactMessage> {
    const message: ContactMessage = { ...input, id: `message-${this.messages.length + 1}`, status: "submitted", createdAt: this.now, handledAt: null, archivedAt: null };
    this.messages.push(message);
    return { ...message };
  }

  async findById(id: string): Promise<ContactMessage | null> {
    return this.messages.find((message) => message.id === id) ?? null;
  }

  async findByIdempotencyKey(key: string): Promise<ContactMessage | null> {
    return this.messages.find((message) => message.idempotencyKey === key) ?? null;
  }

  async updateStatus(id: string, status: ContactMessageStatus, at: Date): Promise<ContactMessage> {
    const message = this.messages.find((candidate) => candidate.id === id);
    if (!message) throw new Error("missing message");
    message.status = status;
    if (status === "handled") message.handledAt = at;
    if (status === "archived") message.archivedAt = at;
    return { ...message };
  }

  async delete(id: string): Promise<void> {
    const index = this.messages.findIndex((message) => message.id === id);
    if (index >= 0) this.messages.splice(index, 1);
  }

  async search(filter: ContactMessageFilter): Promise<MessagePage<ContactMessage>> {
    const term = filter.search?.toLowerCase();
    const matching = this.messages.filter(
      (message) =>
        (!filter.status || message.status === filter.status) &&
        (!filter.subject || message.subject === filter.subject) &&
        (!term || [message.name, message.message, message.reference].some((value) => value.toLowerCase().includes(term))),
    );
    const sorted = sortItems(matching, filter.sort ?? { field: "date", direction: "desc" }, {
      date: (message) => message.createdAt,
      name: (message) => message.name,
      subject: (message) => message.subject,
      status: (message) => message.status,
    });
    const start = (filter.page - 1) * MESSAGES_PAGE_SIZE;
    return { items: sorted.slice(start, start + MESSAGES_PAGE_SIZE), total: sorted.length, page: filter.page, pageCount: Math.max(1, Math.ceil(sorted.length / MESSAGES_PAGE_SIZE)) };
  }

  async countByStatus(status: ContactMessageStatus): Promise<number> {
    return this.messages.filter((message) => message.status === status).length;
  }

  async distinctSubjects(): Promise<string[]> {
    return [...new Set(this.messages.map((message) => message.subject))].sort();
  }
}

export class RecordingContactNotifier implements ContactNotifier {
  readonly notified: ContactMessage[] = [];
  async notifyNewMessage(message: ContactMessage): Promise<void> {
    this.notified.push(message);
  }
}
