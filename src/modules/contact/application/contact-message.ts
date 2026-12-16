export const CONTACT_MESSAGE_STATUSES = ["submitted", "handled", "archived"] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];

// docs/front-office/07 §6.
export const CONTACT_LIMITS = { nameMin: 2, nameMax: 80, subjectMax: 80, messageMin: 10, messageMax: 1000 } as const;

export type ContactMessage = {
  id: string;
  reference: string;
  idempotencyKey: string;
  name: string;
  subject: string;
  message: string;
  source: string;
  status: ContactMessageStatus;
  createdAt: Date;
  handledAt: Date | null;
  archivedAt: Date | null;
};

export type NewContactMessage = Pick<ContactMessage, "reference" | "idempotencyKey" | "name" | "subject" | "message" | "source">;

// Columns the list of messages can be sorted by (BO-03.2): a white list, so an address cannot ask for another column.
export const MESSAGE_SORT_FIELDS = ["date", "name", "subject", "status"] as const;
export type MessageSortField = (typeof MESSAGE_SORT_FIELDS)[number];

export type ContactMessageFilter = {
  status?: ContactMessageStatus;
  subject?: string;
  search?: string;
  // Without a sort: the most recent first.
  sort?: { field: MessageSortField; direction: "asc" | "desc" };
  page: number;
};

export type MessagePage<T> = { items: T[]; total: number; page: number; pageCount: number };

export const MESSAGES_PAGE_SIZE = 20;

// Business day of the shop (Africa/Douala is UTC+1 all year, no daylight saving time).
const DOUALA_OFFSET_MS = 60 * 60 * 1000;

// `YYMMDD`, the day part of a reference.
export function businessDay(at: Date): string {
  const shifted = new Date(at.getTime() + DOUALA_OFFSET_MS);
  const year = String(shifted.getUTCFullYear()).slice(-2);
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function formatContactReference(day: string, sequence: number): string {
  return `MSG-${day}-${String(sequence).padStart(4, "0")}`;
}

export function excerpt(text: string, length = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= length ? flat : `${flat.slice(0, length - 1).trimEnd()}…`;
}
