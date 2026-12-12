import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "./cn";

type PaginationProps = {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  labels: { previous: string; next: string; pageOf: string };
};

export function Pagination({ page, pageCount, hrefFor, labels }: PaginationProps) {
  if (pageCount <= 1) return null;
  const link = "grid size-11 place-items-center rounded-m border border-border text-muted hover:bg-surface-2 hover:text-text";

  return (
    <nav aria-label={labels.pageOf.replace("{page}", String(page)).replace("{count}", String(pageCount))} className="mt-5 flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={link} aria-label={labels.previous}>
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(link, "opacity-40")} aria-hidden="true">
          <ChevronLeft size={20} strokeWidth={2} />
        </span>
      )}
      <span className="text-small text-muted">{labels.pageOf.replace("{page}", String(page)).replace("{count}", String(pageCount))}</span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={link} aria-label={labels.next}>
          <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(link, "opacity-40")} aria-hidden="true">
          <ChevronRight size={20} strokeWidth={2} />
        </span>
      )}
    </nav>
  );
}
