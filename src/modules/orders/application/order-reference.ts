import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";

// Day of the order in Africa/Douala, as YYMMDD: the counter restarts every day (decision D3).
export function referenceDay(at: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TIME_ZONE, year: "2-digit", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}${part("month")}${part("day")}`;
}

// {prefix}-{YYMMDD}-{NNNN}, e.g. CMD-261201-0007; beyond 9999 orders a day the number simply grows.
export function formatOrderReference(prefix: string, day: string, sequence: number): string {
  return `${prefix}-${day}-${String(sequence).padStart(4, "0")}`;
}
