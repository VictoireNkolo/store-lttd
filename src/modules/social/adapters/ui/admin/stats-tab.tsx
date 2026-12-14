import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import type { SocialStatistics } from "../../../application/social";

export const STATS_PERIODS = ["7", "30", "90"] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

type StatsTabProps = { stats: SocialStatistics; period: StatsPeriod; contentNames: Record<string, string> };

function Table({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-80 text-left text-small">
        <caption className="pb-2 text-left font-heading text-small font-bold uppercase tracking-widest">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            {columns.map((column) => (
              <th key={column} scope="col" className="py-2 pr-4 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join("|")} className="border-b border-border">
              {row.map((cell, index) => (
                <td key={`${index}-${cell}`} className={cn("py-2 pr-4", typeof cell === "number" && "tabular-nums")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// BO-08 §4: visits and transmitted orders by origin network, shares by channel, most shared contents.
export function StatsTab({ stats, period, contentNames }: StatsTabProps) {
  const text = getMessages().social;
  const t = text.admin.stats;
  const channelLabels = text.storefront.share.channels as Record<string, string>;
  const empty = stats.byNetwork.length === 0 && stats.sharesByChannel.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-prose text-small text-muted">{t.intro}</p>
      <nav aria-label={t.period} className="flex flex-wrap gap-2">
        {STATS_PERIODS.map((candidate) => (
          <Link
            key={candidate}
            href={`/admin/reseaux?onglet=statistiques&periode=${candidate}`}
            aria-current={candidate === period ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center rounded-m border border-border px-3 font-heading text-caption font-bold uppercase tracking-wider hover:bg-surface-2", candidate === period && "bg-surface-2")}
          >
            {t.periods[candidate]}
          </Link>
        ))}
      </nav>
      {empty ? <p className="text-small text-muted">{t.empty}</p> : null}
      {stats.byNetwork.length > 0 ? <Table caption={t.byNetwork} columns={[t.source, t.visits, t.orders]} rows={stats.byNetwork.map((row) => [row.source, row.visits, row.orders])} /> : null}
      {stats.sharesByChannel.length > 0 ? <Table caption={t.shares} columns={[t.channel, t.count]} rows={stats.sharesByChannel.map((row) => [channelLabels[row.channel] ?? row.channel, row.count])} /> : null}
      {stats.topShared.length > 0 ? (
        <Table caption={t.topShared} columns={[t.content, t.count]} rows={stats.topShared.map((row) => [contentNames[`${row.contentType}:${row.contentId}`] ?? row.contentId, row.count])} />
      ) : null}
    </div>
  );
}
