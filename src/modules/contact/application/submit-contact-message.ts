import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { DomainError } from "@/shared/kernel/errors";
import type { ContactMessageRepository } from "../ports/contact-message-repository";
import { businessDay, CONTACT_LIMITS, formatContactReference, type ContactMessage } from "./contact-message";
import { ContactRateLimited, ContactWhatsAppNotConfigured } from "./contact-errors";
import { buildContactWhatsAppMessage, hasWhatsAppNumber, whatsAppUrl, whatsAppWebUrl } from "./contact-whatsapp";

export const CONTACT_SUBMITTED_ACTION = "contact.message.submitted";
const AUDIT_MODULE = "messages";
const DROPPED_REFERENCE = "MSG-000000-0000";

export type SubmitContactMessageInput = {
  name: string;
  subject: string;
  message: string;
  source: string;
  idempotencyKey: string;
  // Hidden field of the form: only a robot fills it.
  honeypot: string;
  clientIp: string | null;
};

export type SubmitContactMessageResult = {
  reference: string;
  whatsAppMessage: string;
  whatsAppUrl: string;
  whatsAppWebUrl: string;
  // False when the confirmation repeats an earlier one, or when a robot was dropped.
  created: boolean;
  message: ContactMessage | null;
};

export class InvalidContactMessage extends DomainError {
  constructor(readonly field: "name" | "subject" | "message") {
    super("CONTACT_INVALID_MESSAGE", `Invalid contact message field: ${field}.`);
  }
}

type Dependencies = {
  messages: ContactMessageRepository;
  auditLog: AuditLog;
  clock: Clock;
  whatsAppNumber: () => Promise<string>;
  rateLimit: { max: number; windowMinutes: number };
};

// docs/front-office/07 §6: the message is recorded on the server BEFORE the visitor is sent to WhatsApp.
export class SubmitContactMessage {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: SubmitContactMessageInput): Promise<SubmitContactMessageResult> {
    const fields = this.validated(input);
    const number = await this.deps.whatsAppNumber();
    if (!hasWhatsAppNumber(number)) throw new ContactWhatsAppNotConfigured();

    if (input.honeypot.trim() !== "") return this.answer(number, fields, DROPPED_REFERENCE, null, false);

    const existing = await this.deps.messages.findByIdempotencyKey(input.idempotencyKey);
    if (existing) return this.answer(number, existing, existing.reference, existing, false);

    await this.assertWithinRateLimit(input.clientIp);

    const now = this.deps.clock.now();
    const day = businessDay(now);
    const reference = formatContactReference(day, await this.deps.messages.nextSequence(day));
    const created = await this.deps.messages.create({ reference, idempotencyKey: input.idempotencyKey, source: input.source, ...fields });
    await this.deps.auditLog.record({
      userId: null,
      action: CONTACT_SUBMITTED_ACTION,
      module: AUDIT_MODULE,
      entityType: "contactMessage",
      entityId: created.id,
      after: { reference, subject: created.subject, source: created.source },
      ip: input.clientIp ?? undefined,
    });
    return this.answer(number, created, reference, created, true);
  }

  private validated(input: SubmitContactMessageInput): { name: string; subject: string; message: string } {
    const name = input.name.trim();
    const subject = input.subject.trim();
    const message = input.message.trim();
    if (name.length < CONTACT_LIMITS.nameMin || name.length > CONTACT_LIMITS.nameMax) throw new InvalidContactMessage("name");
    if (subject.length < 1 || subject.length > CONTACT_LIMITS.subjectMax) throw new InvalidContactMessage("subject");
    if (message.length < CONTACT_LIMITS.messageMin || message.length > CONTACT_LIMITS.messageMax) throw new InvalidContactMessage("message");
    return { name, subject, message };
  }

  private async assertWithinRateLimit(ip: string | null): Promise<void> {
    if (!ip) return;
    const { max, windowMinutes } = this.deps.rateLimit;
    const since = new Date(this.deps.clock.now().getTime() - windowMinutes * 60_000);
    const recent = await this.deps.auditLog.count({ action: CONTACT_SUBMITTED_ACTION, ip, since });
    if (recent >= max) throw new ContactRateLimited();
  }

  private answer(
    number: string,
    fields: { name: string; subject: string; message: string },
    reference: string,
    message: ContactMessage | null,
    created: boolean,
  ): SubmitContactMessageResult {
    const whatsAppMessage = buildContactWhatsAppMessage({ name: fields.name, subject: fields.subject, message: fields.message, reference });
    return { reference, whatsAppMessage, whatsAppUrl: whatsAppUrl(number, whatsAppMessage), whatsAppWebUrl: whatsAppWebUrl(number, whatsAppMessage), created, message };
  }
}
