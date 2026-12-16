import { X } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "./button";

export type FilterChip = { key: string; label: string; href: string };

// One chip, "Label : value", that links to the list without this filter.
export function filterChip(key: string, label: string, value: string, href: string): FilterChip {
  return { key, label: getMessages().adminTools.list.chip.replace("{label}", label).replace("{value}", value), href };
}

// Active filters of a list as removable chips, plus "Effacer" (docs/back-office/03 §2). Every chip is a link to the
// same list without that filter: the state stays in the URL.
export function FilterChips({ chips, clearHref }: { chips: FilterChip[]; clearHref: string }) {
  if (chips.length === 0) return null;
  const text = getMessages().adminShell.list;
  return (
    <ul aria-label={text.filtersActive} className="flex flex-wrap items-center gap-2" data-testid="filter-chips">
      {chips.map((chip) => (
        <li key={chip.key}>
          <Link
            href={chip.href}
            aria-label={text.removeFilter.replace("{label}", chip.label)}
            className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-border bg-surface-2 px-3 text-small hover:bg-surface"
          >
            {chip.label}
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </li>
      ))}
      <li>
        <Link href={clearHref} className={buttonClasses("ghost", "sm")}>
          {text.clearFilters}
        </Link>
      </li>
    </ul>
  );
}
