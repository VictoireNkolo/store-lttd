// Docs/back-office/10 §1 (WhatsApp): digits only, country code 237, 12 digits.
export function isValidWhatsappNumber(value: string): boolean {
  return /^237\d{9}$/.test(value);
}

// Builds the wa.me link: the "Test" button of the WhatsApp settings and the maintenance page.
export function whatsappLink(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

// Notification addresses are typed one per line or separated by commas or semicolons.
export function parseEmailList(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
