import Link from "next/link";
import { cn } from "./cn";

type Tab = { id: string; label: string; href: string };

// Tabs as links: the active tab lives in the URL (?onglet=…), so it survives a reload and can be shared.
export function AdminTabs({ tabs, active, label }: { tabs: Tab[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-4 font-heading text-small font-bold",
            tab.id === active ? "border-primary text-text" : "border-transparent text-muted hover:text-text",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function ItemPanel({ summary, children, open }: { summary: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-m border border-border bg-surface">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3 px-4 py-3">{summary}</summary>
      <div className="flex flex-col gap-4 border-t border-border p-4">{children}</div>
    </details>
  );
}
