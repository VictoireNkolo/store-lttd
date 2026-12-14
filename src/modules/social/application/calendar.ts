import type { NetworkStatus, SocialNetwork, SocialPost } from "./social";

export type CalendarView = "month" | "week";
export type CalendarDay = { date: string; inPeriod: boolean };
export type CalendarEntry = { postId: string; title: string; network: SocialNetwork; status: NetworkStatus["status"]; time: string };

const DAY_MS = 86_400_000;
// The shop's days follow Africa/Douala (UTC+1, no daylight saving time).
const DOUALA_OFFSET_MS = 3_600_000;

const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const parse = (date: string) => Date.parse(`${date}T00:00:00Z`);
const mondayOf = (ms: number) => ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY_MS;

// Days of the month (whole weeks, Monday first) or of the week around `anchor` (YYYY-MM-DD).
export function calendarDays(view: CalendarView, anchor: string): CalendarDay[] {
  const start = parse(anchor);
  if (view === "week") return Array.from({ length: 7 }, (_, index) => ({ date: toIso(mondayOf(start) + index * DAY_MS), inPeriod: true }));

  const first = new Date(start);
  first.setUTCDate(1);
  const month = first.getUTCMonth();
  const gridStart = mondayOf(first.getTime());
  const last = Date.UTC(first.getUTCFullYear(), month + 1, 0);
  const weeks = Math.ceil((last - gridStart) / DAY_MS / 7 + 1 / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const ms = gridStart + index * DAY_MS;
    return { date: toIso(ms), inPeriod: new Date(ms).getUTCMonth() === month };
  });
}

export function shiftAnchor(view: CalendarView, anchor: string, direction: 1 | -1): string {
  const start = new Date(parse(anchor));
  if (view === "week") return toIso(start.getTime() + direction * 7 * DAY_MS);
  return toIso(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + direction, 1));
}

// Scheduled and published networks of the publications, by day of the shop; drafts without a date are not listed.
export function entriesByDay(posts: SocialPost[], network?: SocialNetwork): Map<string, CalendarEntry[]> {
  const byDay = new Map<string, CalendarEntry[]>();
  for (const post of posts) {
    if (!post.scheduledAt) continue;
    const local = new Date(post.scheduledAt.getTime() + DOUALA_OFFSET_MS).toISOString();
    for (const candidate of post.networks) {
      const state = post.statusByNetwork[candidate];
      if (!state || state.status === "draft" || (network && candidate !== network)) continue;
      const list = byDay.get(local.slice(0, 10)) ?? [];
      list.push({ postId: post.id, title: post.title, network: candidate, status: state.status, time: local.slice(11, 16) });
      byDay.set(local.slice(0, 10), list);
    }
  }
  return byDay;
}
