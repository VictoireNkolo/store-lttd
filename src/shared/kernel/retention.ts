// Retention durations (decision D12, docs/commun/05 §5). Defaults come from the documents; each one can be
// changed in the environment (see .env.example) until the settings screen offers them.
export type RetentionPolicy = {
  ordersMonths: number;
  contactMessagesMonths: number;
  auditMonths: number;
  trashDays: number;
  // A media that no content uses is purged only once it is older than this (an upload may not be attached yet).
  orphanMediaDays: number;
};

export const DEFAULT_RETENTION: RetentionPolicy = {
  ordersMonths: 36,
  contactMessagesMonths: 12,
  auditMonths: 12,
  trashDays: 30,
  orphanMediaDays: 30,
};

function positiveInteger(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  // 0 or a negative value would purge everything: it is never accepted.
  return Number.isInteger(value) && value >= 1 ? value : fallback;
}

export function readRetentionPolicy(env: Record<string, string | undefined> = process.env): RetentionPolicy {
  return {
    ordersMonths: positiveInteger(env.RETENTION_ORDERS_MONTHS, DEFAULT_RETENTION.ordersMonths),
    contactMessagesMonths: positiveInteger(env.RETENTION_MESSAGES_MONTHS, DEFAULT_RETENTION.contactMessagesMonths),
    auditMonths: positiveInteger(env.RETENTION_AUDIT_MONTHS, DEFAULT_RETENTION.auditMonths),
    trashDays: positiveInteger(env.RETENTION_TRASH_DAYS, DEFAULT_RETENTION.trashDays),
    orphanMediaDays: positiveInteger(env.RETENTION_ORPHAN_MEDIA_DAYS, DEFAULT_RETENTION.orphanMediaDays),
  };
}

const DAY_MS = 86_400_000;

export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

// Calendar months, in UTC; the day is clamped to the length of the target month (31 May - 3 months = 28 Feb).
export function monthsBefore(now: Date, months: number): Date {
  const target = new Date(now.getTime());
  const day = target.getUTCDate();
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}
