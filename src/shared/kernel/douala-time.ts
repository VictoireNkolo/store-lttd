// Africa/Douala is UTC+1 all year round (West Africa Time, no daylight saving): the admin enters dates and
// times in Douala time with <input type="datetime-local">, stored as UTC instants.
const OFFSET_MS = 60 * 60 * 1000;
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function fromDoualaInput(value: string): Date | null {
  if (!LOCAL_DATE_TIME.test(value)) return null;
  const date = new Date(`${value}:00+01:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toDoualaInput(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 16);
}
