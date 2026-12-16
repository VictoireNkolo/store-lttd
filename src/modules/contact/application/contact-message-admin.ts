import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { runBulk, type BulkResult } from "@/shared/kernel/bulk";
import type { Clock } from "@/shared/kernel/clock";
import type { ContactInboxCounter } from "../ports/contact-inbox-counter";
import type { ContactMessageRepository } from "../ports/contact-message-repository";
import { ContactMessageNotFound, InvalidContactTransition } from "./contact-errors";
import type { ContactMessage, ContactMessageFilter, ContactMessageStatus, MessagePage } from "./contact-message";

type Actor = { userId: string };
type Dependencies = { messages: ContactMessageRepository; auditLog: AuditLog; clock: Clock };

const AUDIT_MODULE = "messages";

export const BULK_MESSAGE_ACTIONS = ["handled", "archive"] as const;
export type BulkMessageAction = (typeof BULK_MESSAGE_ACTIONS)[number];

// Which statuses a message may leave for which (docs/back-office/09 §2).
const ALLOWED_TRANSITIONS: Record<ContactMessageStatus, readonly ContactMessageStatus[]> = {
  submitted: ["handled", "archived"],
  handled: ["archived"],
  archived: [],
};

export class ContactMessageAdmin implements ContactInboxCounter {
  constructor(private readonly deps: Dependencies) {}

  list(filter: ContactMessageFilter): Promise<MessagePage<ContactMessage>> {
    return this.deps.messages.search(filter);
  }

  subjects(): Promise<string[]> {
    return this.deps.messages.distinctSubjects();
  }

  async get(id: string): Promise<ContactMessage> {
    return this.find(id);
  }

  // "Transmis" = not read yet: the counter of the menu and of the dashboard.
  toProcessCount(): Promise<number> {
    return this.deps.messages.countByStatus("submitted");
  }

  markHandled(actor: Actor, id: string): Promise<ContactMessage> {
    return this.transition(actor, id, "handled", "contact.message.handled");
  }

  archive(actor: Actor, id: string): Promise<ContactMessage> {
    return this.transition(actor, id, "archived", "contact.message.archived");
  }

  // Mark as handled or archive several messages at once (BO-03.2): each one goes through the rules of a single action
  // (allowed transition, journal), and the result tells which ones were refused.
  bulk(actor: Actor, action: BulkMessageAction, ids: readonly string[]): Promise<BulkResult> {
    return runBulk(
      ids,
      async (id) => {
        const message = await this.deps.messages.findById(id);
        return message ? { name: message.reference } : null;
      },
      async (id) => void (await (action === "handled" ? this.markHandled(actor, id) : this.archive(actor, id))),
    );
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const message = await this.find(id);
    await this.deps.messages.delete(id);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "contact.message.deleted",
      module: AUDIT_MODULE,
      entityType: "contactMessage",
      entityId: id,
      before: { reference: message.reference, subject: message.subject },
    });
  }

  private async transition(actor: Actor, id: string, to: ContactMessageStatus, action: string): Promise<ContactMessage> {
    const message = await this.find(id);
    if (!ALLOWED_TRANSITIONS[message.status].includes(to)) throw new InvalidContactTransition(message.status, to);
    const updated = await this.deps.messages.updateStatus(id, to, this.deps.clock.now(), actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action,
      module: AUDIT_MODULE,
      entityType: "contactMessage",
      entityId: id,
      before: { status: message.status },
      after: { status: to },
    });
    return updated;
  }

  private async find(id: string): Promise<ContactMessage> {
    const message = await this.deps.messages.findById(id);
    if (!message) throw new ContactMessageNotFound();
    return message;
  }
}
