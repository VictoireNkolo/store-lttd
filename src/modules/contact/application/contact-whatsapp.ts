// WhatsApp message of the contact page (docs/front-office/07 §6). The reference is the one recorded
// on the server, so that the team finds the message again in the admin (CLAUDE.md §4.6).
// The preview shown before the message is recorded has no reference yet.
export type ContactWhatsAppInput = { name: string; subject: string; message: string; reference: string | null };

export function buildContactWhatsAppMessage({ name, subject, message, reference }: ContactWhatsAppInput): string {
  return [
    "Bonjour LTDD,",
    "",
    `Nom : ${name}`,
    `Objet : ${subject}`,
    "",
    message,
    "",
    "(Message envoyé depuis la page Contact du site)",
    ...(reference ? [`Réf. : ${reference}`] : []),
  ].join("\n");
}

function digitsOnly(number: string): string {
  return number.replace(/\D/g, "");
}

export function hasWhatsAppNumber(number: string): boolean {
  return digitsOnly(number).length >= 8;
}

export function whatsAppUrl(number: string, text: string): string {
  return `https://wa.me/${digitsOnly(number)}?text=${encodeURIComponent(text)}`;
}

export function whatsAppWebUrl(number: string, text: string): string {
  return `https://web.whatsapp.com/send?phone=${digitsOnly(number)}&text=${encodeURIComponent(text)}`;
}
