import { getMessages } from "@/shared/i18n/messages";
import type { Mailer } from "@/shared/kernel/mailer";
import type { ActivationNotifier } from "../../ports/activation-notifier";

export class EmailActivationNotifier implements ActivationNotifier {
  constructor(private readonly mailer: Mailer) {}

  async sendActivationLink(recipient: { email: string; name: string }, link: string): Promise<void> {
    const mail = getMessages().admin.users.activationEmail;
    await this.mailer.send({
      to: recipient.email,
      subject: mail.subject,
      text: [mail.greeting.replace("{name}", recipient.name), "", mail.body, link, "", mail.expiry].join("\n"),
    });
  }
}
