import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { calendarDays, entriesByDay, shiftAnchor, type CalendarView } from "../../../application/calendar";
import { SOCIAL_NETWORKS, type PostStatus, type SocialNetwork, type SocialPost } from "../../../application/social";

type CalendarTabProps = { posts: SocialPost[]; view: CalendarView; anchor: string; network: SocialNetwork | null; today: string };

const TONES: Record<PostStatus, StatusTone> = { draft: "neutral", scheduled: "primary", published: "success", failed: "danger" };
const MONTH_FORMAT = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY_FORMAT = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function href(view: CalendarView, anchor: string, network: SocialNetwork | null): string {
  const query = new URLSearchParams({ onglet: "calendrier", vue: view, date: anchor });
  if (network) query.set("reseau", network);
  return `/admin/reseaux?${query}`;
}

// BO-08 §3: monthly and weekly calendar of the scheduled and published publications, filterable by network.
export function CalendarTab({ posts, view, anchor, network, today }: CalendarTabProps) {
  const text = getMessages().social;
  const t = text.admin.calendar;
  const days = calendarDays(view, anchor);
  const entries = entriesByDay(posts, network ?? undefined);
  const undated = posts.filter((post) => !post.scheduledAt).length;
  const linkClass = "inline-flex min-h-11 items-center rounded-m border border-border px-3 font-heading text-caption font-bold uppercase tracking-wider hover:bg-surface-2";

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-small text-muted">{t.intro}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href(view, shiftAnchor(view, anchor, -1), network)} className={linkClass}>
          {t.previous}
        </Link>
        <Link href={href(view, today, network)} className={linkClass}>
          {t.today}
        </Link>
        <Link href={href(view, shiftAnchor(view, anchor, 1), network)} className={linkClass}>
          {t.next}
        </Link>
        <h2 className="px-2 font-heading text-h4 font-extrabold capitalize">{MONTH_FORMAT.format(new Date(`${anchor}T00:00:00Z`))}</h2>
        <nav aria-label={t.network} className="ml-auto flex flex-wrap gap-2">
          {(["month", "week"] as const).map((candidate) => (
            <Link key={candidate} href={href(candidate, anchor, network)} aria-current={candidate === view ? "page" : undefined} className={cn(linkClass, candidate === view && "bg-surface-2")}>
              {t[candidate]}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.network}>
        <Link href={href(view, anchor, null)} aria-current={network === null ? "true" : undefined} className={cn(linkClass, network === null && "bg-surface-2")}>
          {t.allNetworks}
        </Link>
        {SOCIAL_NETWORKS.map((candidate) => (
          <Link key={candidate} href={href(view, anchor, candidate)} aria-current={network === candidate ? "true" : undefined} className={cn(linkClass, network === candidate && "bg-surface-2")}>
            {text.networks[candidate]}
          </Link>
        ))}
      </div>

      <ol className="grid gap-2 md:grid-cols-7" aria-label={MONTH_FORMAT.format(new Date(`${anchor}T00:00:00Z`))}>
        {days.map((day) => {
          const items = entries.get(day.date) ?? [];
          return (
            <li key={day.date} data-day={day.date} className={cn("flex min-h-24 flex-col gap-1 rounded-m border border-border p-2", !day.inPeriod && "opacity-50", day.date === today && "border-primary")}>
              <span className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{DAY_FORMAT.format(new Date(`${day.date}T00:00:00Z`))}</span>
              <ul className="flex flex-col gap-1">
                {items.map((entry) => (
                  <li key={`${entry.postId}-${entry.network}`} className="flex flex-col gap-1 text-small">
                    <span>
                      {entry.time} · {entry.title}
                    </span>
                    <StatusBadge tone={TONES[entry.status]}>{`${text.networks[entry.network]} · ${text.admin.publications.statuses[entry.status]}`}</StatusBadge>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {entries.size === 0 ? <p className="text-small text-muted">{t.empty}</p> : null}
      {undated > 0 ? <p className="text-small text-muted">{t.unscheduled.replace("{count}", String(undated))}</p> : null}
    </div>
  );
}
