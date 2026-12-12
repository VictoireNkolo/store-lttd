import { getMessages } from "@/shared/i18n/messages";
import type { Mailer } from "@/shared/kernel/mailer";
import { logger } from "@/shared/logging/logger";

// Internal e-mail to the team for each new order (docs/back-office/09 §4); the customer never receives any.
// Sent after the transaction: a failed e-mail never loses the order, it is only logged (without personal data).
export class EmailOrderNotifier {
  constructor(
    private readonly mailer: Mailer,
    private readonly recipients: () => Promise<string[]>,
    private readonly adminUrl: string,
  ) {}

  async orderSubmitted(order: { reference: string; whatsAppMessage: string }): Promise<void> {
    try {
      const to = (await this.recipients()).filter(Boolean);
      if (to.length === 0) return;
      const mail = getMessages().commerce.orderEmail;
      const text = [mail.body.replace("{reference}", order.reference), "", order.whatsAppMessage, "", `${mail.link} ${this.adminUrl}/admin/commandes`].join("\n");
      await Promise.all(to.map((recipient) => this.mailer.send({ to: recipient, subject: mail.subject.replace("{reference}", order.reference), text })));
    } catch (error) {
      logger.error({ err: error, reference: order.reference }, "order notification e-mail failed");
    }
  }
}
