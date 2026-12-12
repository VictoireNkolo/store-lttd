import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";

// BUSINESS_TIME_ZONE (Africa/Douala) is UTC+1 all year round, without daylight saving time.
const BUSINESS_UTC_OFFSET = "+01:00";
const DAY_MS = 24 * 60 * 60 * 1000;

export { BUSINESS_TIME_ZONE };

function parseDay(day: string | undefined): Date | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const start = new Date(`${day}T00:00:00${BUSINESS_UTC_OFFSET}`);
  if (Number.isNaN(start.getTime())) return undefined;
  // `2026-02-31` is rolled over by Date: reject it.
  return start.toLocaleDateString("sv-SE", { timeZone: BUSINESS_TIME_ZONE }) === day ? start : undefined;
}

// Whole days of the business time zone: [start of `from`, start of the day after `to`).
export function businessPeriod(from: string | undefined, to: string | undefined): { from?: Date; until?: Date } {
  const start = parseDay(from);
  const end = parseDay(to);
  return { from: start, until: end ? new Date(end.getTime() + DAY_MS) : undefined };
}
