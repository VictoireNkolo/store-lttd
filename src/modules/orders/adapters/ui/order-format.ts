import type { StatusTone } from "@/shared/ui/status-badge";
import type { OrderStatus } from "../../application/order";

export const ORDER_STATUS_TONES: Record<OrderStatus, StatusTone> = {
  submitted: "primary",
  confirmed: "success",
  preparing: "outline",
  delivered: "neutral",
  cancelled: "danger",
  expired: "neutral",
};

export const ORDER_DATE_TIME = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Douala" });

const RELATIVE = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

// « il y a 3 heures », « dans 2 jours ».
export function relativeTime(date: Date, now: Date): string {
  const delta = date.getTime() - now.getTime();
  for (const [unit, size] of UNITS) if (Math.abs(delta) >= size) return RELATIVE.format(Math.round(delta / size), unit);
  return RELATIVE.format(0, "minute");
}
