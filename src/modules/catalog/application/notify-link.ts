// "Me prévenir sur WhatsApp" (FO-04 §2): a message to the shop, not an order. The number comes from the settings;
// without a number the button is not offered.
export function notifyLink(whatsappNumber: string, messageTemplate: string, product: { name: string; ref: string }): string | null {
  const digits = whatsappNumber.replace(/\D/g, "");
  if (digits === "") return null;
  const message = messageTemplate.replace("{name}", product.name).replace("{ref}", product.ref);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
