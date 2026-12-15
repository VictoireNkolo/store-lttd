import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "./cn";

type SortHeaderProps = {
  label: string;
  // Address of the list sorted by this column (the page goes back to 1).
  href: string;
  // Null when the list is sorted by another column.
  direction: "asc" | "desc" | null;
  className?: string;
  children?: ReactNode;
};

// Column header of a sortable table: a link, so the sort lives in the URL and works without JavaScript.
export function SortHeader({ label, href, direction, className }: SortHeaderProps) {
  const text = getMessages().adminShell.list;
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <th scope="col" aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"} className={cn("px-3 py-2 text-left font-heading text-caption font-bold uppercase tracking-widest text-muted", className)}>
      <Link href={href} aria-label={`${text.sortBy.replace("{column}", label)}${direction ? ` (${direction === "asc" ? text.sortAscending : text.sortDescending})` : ""}`} className="inline-flex min-h-11 items-center gap-1 hover:text-text">
        {label}
        <Icon size={16} strokeWidth={2} aria-hidden="true" />
      </Link>
    </th>
  );
}
