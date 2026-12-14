// "décembre 2020", or the year alone when the month is not known (awards, events).
export function formatMonthYear(date: { year: number; month: number | null }): string {
  const day = new Date(Date.UTC(date.year, (date.month ?? 1) - 1, 1));
  return new Intl.DateTimeFormat("fr-FR", date.month ? { month: "long", year: "numeric", timeZone: "UTC" } : { year: "numeric", timeZone: "UTC" }).format(day);
}
