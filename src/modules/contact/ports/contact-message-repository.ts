import type { ContactMessage, ContactMessageFilter, ContactMessageStatus, MessagePage, NewContactMessage } from "../application/contact-message";

export interface ContactMessageRepository {
  // Next number of the business day (`YYMMDD`), atomic: two visitors never get the same reference.
  nextSequence(day: string): Promise<number>;
  create(message: NewContactMessage): Promise<ContactMessage>;
  findById(id: string): Promise<ContactMessage | null>;
  findByIdempotencyKey(key: string): Promise<ContactMessage | null>;
  updateStatus(id: string, status: ContactMessageStatus, at: Date, userId: string): Promise<ContactMessage>;
  delete(id: string): Promise<void>;
  search(filter: ContactMessageFilter): Promise<MessagePage<ContactMessage>>;
  countByStatus(status: ContactMessageStatus): Promise<number>;
  distinctSubjects(): Promise<string[]>;
}
