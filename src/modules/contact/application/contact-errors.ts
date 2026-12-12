import { DomainError } from "@/shared/kernel/errors";

export class ContactRateLimited extends DomainError {
  constructor() {
    super("CONTACT_RATE_LIMITED", "Too many contact messages from this address.");
  }
}

export class ContactWhatsAppNotConfigured extends DomainError {
  constructor() {
    super("CONTACT_WHATSAPP_NOT_CONFIGURED", "No WhatsApp number is configured.");
  }
}

export class ContactMessageNotFound extends DomainError {
  constructor() {
    super("CONTACT_MESSAGE_NOT_FOUND", "Contact message not found.");
  }
}

export class InvalidContactTransition extends DomainError {
  constructor(from: string, to: string) {
    super("CONTACT_INVALID_TRANSITION", `A ${from} message cannot become ${to}.`);
  }
}
