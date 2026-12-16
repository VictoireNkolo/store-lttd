import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "./cn";

type SortLinkProps = {
  label: string;
  // Address of the list sorted by this column (the page goes back to 1).
  href: string;
  // Null when the list is sorted by another column.
  direction: "asc" | "desc" | null;
  className?: string;
};

// The link of a sortable column: the sort lives in the URL and works without JavaScript.
export function SortLink({ label, href, direction, className }: SortLinkProps) {
  const text = getMessages().adminShell.list;
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <Link
      href={href}
      aria-label={`${text.sortBy.replace("{column}", label)}${direction ? ` (${direction === "asc" ? text.sortAscending : text.sortDescending})` : ""}`}
      className={cn("inline-flex min-h-11 items-center gap-1 font-heading text-caption font-bold uppercase tracking-widest text-muted hover:text-text", className)}
    >
      {label}
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}

// Column header of a sortable table.
export function SortHeader({ label, href, direction, className }: SortLinkProps) {
  return (
    <th scope="col" aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"} className={cn("px-3 py-2 text-left", className)}>
      <SortLink label={label} href={href} direction={direction} />
    </th>
  );
}

type SortBarProps = {
  columns: readonly { field: string; label: string }[];
  current: { field: string; direction: "asc" | "desc" };
  hrefFor: (field: string) => string;
};

// The same sort for a list made of cards (no table, so no column header): one link per sortable column.
export function SortBar({ columns, current, hrefFor }: SortBarProps) {
  const text = getMessages().adminTools.list;
  return (
    <nav aria-label={text.sortBar} className="flex flex-wrap items-center gap-x-4">
      <span className="text-caption font-bold uppercase tracking-widest text-muted">{text.sortBarLabel}</span>
      <ul className="flex flex-wrap items-center gap-x-4" data-testid="sort-bar">
        {columns.map((column) => (
          <li key={column.field}>
            <SortLink label={column.label} href={hrefFor(column.field)} direction={current.field === column.field ? current.direction : null} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
