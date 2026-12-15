// Dates of the retention rules. The durations themselves are the `retention` group of the settings
// (decision D12, docs/back-office/10): the scheduled tasks read it at each run.
// Floor applied when a duration is read, whatever was stored: a 0, a negative number or a NaN must never turn a
// retention rule into "delete everything".
export function atLeastOne(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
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
