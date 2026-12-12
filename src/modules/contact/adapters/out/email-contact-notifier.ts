import { getMessages } from "@/shared/i18n/messages";
import type { Mailer } from "@/shared/kernel/mailer";
import type { ContactMessage } from "../../application/contact-message";
import type { ContactNotifier } from "../../ports/contact-notifier";

// Internal e-mail to the addresses of Settings > Notifications. The visitor never receives one (docs/front-office/07 §6).
export class EmailContactNotifier implements ContactNotifier {
  constructor(
    private readonly mailer: Mailer,
    private readonly recipients: () => Promise<string[]>,
    private readonly adminUrl: string,
  ) {}

  async notifyNewMessage(message: ContactMessage): Promise<void> {
    const mail = getMessages().contentPages.admin.messages.email;
    for (const to of await this.recipients()) {
      await this.mailer.send({
        to,
        subject: mail.subject.replace("{reference}", message.reference),
        text: [`${mail.from} : ${message.name}`, `${mail.subjectLabel} : ${message.subject}`, "", message.message, "", `${this.adminUrl}/admin/messages`].join("\n"),
      });
    }
  }
}
