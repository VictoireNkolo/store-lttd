import type { Mailer } from "@/shared/kernel/mailer";
import { getMessages } from "@/shared/i18n/messages";
import type { PasswordResetNotifier } from "../../ports/password-reset-notifier";

export class EmailPasswordResetNotifier implements PasswordResetNotifier {
  constructor(private readonly mailer: Mailer) {}

  async sendResetLink(recipient: { email: string; name: string }, link: string): Promise<void> {
    const mail = getMessages().admin.auth.resetEmail;
    await this.mailer.send({
      to: recipient.email,
      subject: mail.subject,
      text: [mail.greeting.replace("{name}", recipient.name), "", mail.body, link, "", mail.ignore].join("\n"),
    });
  }
}
