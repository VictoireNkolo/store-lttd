import type { ContactMessage as ContactMessageRow, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { MESSAGES_PAGE_SIZE, type ContactMessage, type ContactMessageFilter, type ContactMessageStatus, type MessagePage, type NewContactMessage } from "../../application/contact-message";
import type { ContactInboxCounter, ContactInboxPreview, InboxPreview } from "../../ports/contact-inbox-counter";
import type { ContactMessageRepository } from "../../ports/contact-message-repository";

const EXCERPT_LENGTH = 90;

const SORT_COLUMN = { date: "createdAt", name: "name", subject: "subject", status: "status" } as const;

// A second key keeps the pages stable when many messages share the sorted value.
function orderByOf(filter: Pick<ContactMessageFilter, "sort">): Prisma.ContactMessageOrderByWithRelationInput[] {
  const sort = filter.sort ?? { field: "date", direction: "desc" };
  return [{ [SORT_COLUMN[sort.field]]: sort.direction }, { id: "asc" }];
}

function toDomain(row: ContactMessageRow): ContactMessage {
  return {
    id: row.id,
    reference: row.reference,
    idempotencyKey: row.idempotencyKey,
    name: row.name,
    subject: row.subject,
    message: row.message,
    source: row.source,
    status: row.status,
    createdAt: row.createdAt,
    handledAt: row.handledAt,
    archivedAt: row.archivedAt,
  };
}

export class PrismaContactMessageRepository implements ContactMessageRepository, ContactInboxCounter, ContactInboxPreview {
  constructor(private readonly client: TransactionClient) {}

  // A single upsert statement: concurrent visitors queue on the row lock and get consecutive numbers.
  async nextSequence(day: string): Promise<number> {
    const counter = await this.client.contactMessageCounter.upsert({
      where: { day },
      create: { day, value: 1 },
      update: { value: { increment: 1 } },
    });
    return counter.value;
  }

  async create(message: NewContactMessage): Promise<ContactMessage> {
    return toDomain(await this.client.contactMessage.create({ data: message }));
  }

  async findById(id: string): Promise<ContactMessage | null> {
    const row = await this.client.contactMessage.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIdempotencyKey(key: string): Promise<ContactMessage | null> {
    const row = await this.client.contactMessage.findUnique({ where: { idempotencyKey: key } });
    return row ? toDomain(row) : null;
  }

  async updateStatus(id: string, status: ContactMessageStatus, at: Date, userId: string): Promise<ContactMessage> {
    const stamps: Prisma.ContactMessageUpdateInput =
      status === "handled" ? { handledAt: at, handledBy: userId } : status === "archived" ? { archivedAt: at, archivedBy: userId } : {};
    return toDomain(await this.client.contactMessage.update({ where: { id }, data: { status, ...stamps } }));
  }

  async delete(id: string): Promise<void> {
    await this.client.contactMessage.delete({ where: { id } });
  }

  async search(filter: ContactMessageFilter): Promise<MessagePage<ContactMessage>> {
    const term = filter.search?.trim();
    const where: Prisma.ContactMessageWhereInput = {
      status: filter.status,
      subject: filter.subject,
      ...(term
        ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { message: { contains: term, mode: "insensitive" } }, { reference: { contains: term, mode: "insensitive" } }] }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.client.contactMessage.count({ where }),
      this.client.contactMessage.findMany({ where, orderBy: orderByOf(filter), skip: (filter.page - 1) * MESSAGES_PAGE_SIZE, take: MESSAGES_PAGE_SIZE }),
    ]);
    return { items: rows.map(toDomain), total, page: filter.page, pageCount: Math.max(1, Math.ceil(total / MESSAGES_PAGE_SIZE)) };
  }

  countByStatus(status: ContactMessageStatus): Promise<number> {
    return this.client.contactMessage.count({ where: { status } });
  }

  toProcessCount(): Promise<number> {
    return this.countByStatus("submitted");
  }

  async recentToProcess(limit: number): Promise<InboxPreview[]> {
    const rows = await this.client.contactMessage.findMany({ where: { status: "submitted" }, orderBy: { createdAt: "desc" }, take: limit, select: { id: true, name: true, subject: true, message: true, createdAt: true } });
    return rows.map((row) => ({ id: row.id, name: row.name, subject: row.subject, excerpt: row.message.length > EXCERPT_LENGTH ? `${row.message.slice(0, EXCERPT_LENGTH).trimEnd()}…` : row.message, createdAt: row.createdAt }));
  }

  async distinctSubjects(): Promise<string[]> {
    const rows = await this.client.contactMessage.findMany({ distinct: ["subject"], select: { subject: true }, orderBy: { subject: "asc" } });
    return rows.map((row) => row.subject);
  }
}
