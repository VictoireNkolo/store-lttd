import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { OrderCustomer, OrderFulfillment, OrderLine, OrderTotals } from "./order";
import { formatCameroonPhone } from "./phone";

// Practical limit of a wa.me link (CDC 10.7): beyond it, the compact version is sent.
export const MAX_MESSAGE_LENGTH = 1_800;

// Texts of the message (messages/fr.json); the introduction and the closing come from Settings > WhatsApp.
export type WhatsAppLabels = {
  request: string;
  reference: string;
  customer: string;
  phone: string;
  location: string;
  pickupLocation: string;
  items: string;
  size: string;
  color: string;
  quantity: string;
  unitPrice: string;
  subtotal: string;
  discount: string;
  delivery: string;
  deliveryToConfirm: string;
  pickupFree: string;
  total: string;
  plusDelivery: string;
  mode: string;
  modeDelivery: string;
  modePickup: string;
  comment: string;
  noComment: string;
  confirmationRequest: string;
  itemCount: string;
  compactDetail: string;
};

export type WhatsAppSettings = { introduction: string; closing: string };

export type MessageInput = {
  reference: string;
  customer: OrderCustomer;
  fulfillment: OrderFulfillment;
  lines: readonly OrderLine[];
  totals: OrderTotals;
  customerNote: string;
};

const price = (amount: number) => formatPrice(fcfa(amount));

function deliveryText(input: MessageInput, labels: WhatsAppLabels): string {
  if (input.fulfillment.mode === "pickup") return labels.pickupFree;
  return input.totals.deliveryFee === null ? labels.deliveryToConfirm : price(input.totals.deliveryFee);
}

function totalText(input: MessageInput, labels: WhatsAppLabels): string {
  const toConfirm = input.fulfillment.mode === "delivery" && input.totals.deliveryFee === null;
  return `${price(input.totals.total)}${toConfirm ? ` ${labels.plusDelivery}` : ""}`;
}

function locationText(input: MessageInput, labels: WhatsAppLabels): string {
  if (input.fulfillment.mode === "pickup") return labels.pickupLocation;
  return [input.fulfillment.zoneName, input.fulfillment.address.trim()].filter(Boolean).join(", ");
}

function lineText(line: OrderLine, labels: WhatsAppLabels): string {
  return `- ${line.productName} (${line.productRef}) – ${line.brandName} – ${labels.size} : ${line.size} – ${labels.color} : ${line.color} – ${labels.quantity} : ${line.quantity} – ${labels.unitPrice} : ${price(line.unitPrice)}`;
}

function opening(settings: WhatsAppSettings, labels: WhatsAppLabels): string {
  return [settings.introduction.trim(), labels.request].filter(Boolean).join(" ");
}

function fullMessage(input: MessageInput, labels: WhatsAppLabels, settings: WhatsAppSettings): string {
  const blocks = [
    opening(settings, labels),
    [
      `${labels.reference} : ${input.reference}`,
      `${labels.customer} : ${input.customer.name}`,
      `${labels.phone} : ${formatCameroonPhone(input.customer.phone)}`,
      `${labels.location} : ${locationText(input, labels)}`,
    ].join("\n"),
    [`${labels.items} :`, ...input.lines.map((line) => lineText(line, labels))].join("\n"),
    [
      `${labels.subtotal} : ${price(input.totals.subtotal)}`,
      `${labels.discount} : ${price(input.totals.discount)}`,
      `${labels.delivery} : ${deliveryText(input, labels)}`,
      `${labels.total} : ${totalText(input, labels)}`,
    ].join("\n"),
    [
      `${labels.mode} : ${input.fulfillment.mode === "pickup" ? labels.modePickup : labels.modeDelivery}`,
      `${labels.comment} : ${input.customerNote.trim() || labels.noComment}`,
    ].join("\n"),
    [labels.confirmationRequest, settings.closing.trim()].filter(Boolean).join("\n"),
  ];
  return blocks.join("\n\n");
}

function compactMessage(input: MessageInput, labels: WhatsAppLabels, settings: WhatsAppSettings): string {
  const itemCount = input.lines.reduce((sum, line) => sum + line.quantity, 0);
  return [
    opening(settings, labels),
    [
      `${labels.reference} : ${input.reference}`,
      `${labels.customer} : ${input.customer.name}`,
      `${labels.phone} : ${formatCameroonPhone(input.customer.phone)}`,
      `${labels.itemCount} : ${itemCount}`,
      `${labels.total} : ${totalText(input, labels)}`,
      labels.compactDetail,
    ].join("\n"),
    [labels.confirmationRequest, settings.closing.trim()].filter(Boolean).join("\n"),
  ].join("\n\n");
}

// docs/front-office/06 §5 (WhatsAppMessage.fromOrder): the same reference and the same frozen prices as the order.
export function buildWhatsAppMessage(input: MessageInput, labels: WhatsAppLabels, settings: WhatsAppSettings): string {
  const full = fullMessage(input, labels, settings);
  return full.length <= MAX_MESSAGE_LENGTH ? full : compactMessage(input, labels, settings);
}

export function whatsAppUrls(number: string, message: string): { app: string; web: string } {
  const text = encodeURIComponent(message);
  return { app: `https://wa.me/${number}?text=${text}`, web: `https://web.whatsapp.com/send?phone=${number}&text=${text}` };
}
