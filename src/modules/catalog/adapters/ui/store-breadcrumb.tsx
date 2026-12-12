import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { JsonLd } from "./json-ld";

export type Crumb = { label: string; href?: string };

// Breadcrumb of the pages two levels deep (FO-01 §5), with its BreadcrumbList markup.
export function StoreBreadcrumb({ crumbs, origin }: { crumbs: Crumb[]; origin: string }) {
  const text = getMessages().store;
  const all: Crumb[] = [{ label: text.home, href: "/" }, ...crumbs];
  return (
    <nav aria-label={text.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-2 text-small text-muted">
        {all.map((crumb, index) => (
          <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true">›</span> : null}
            {crumb.href && index < all.length - 1 ? (
              <Link href={crumb.href} className="hover:text-text">
                {crumb.label}
              </Link>
            ) : (
              <span aria-current={index === all.length - 1 ? "page" : undefined} className={index === all.length - 1 ? "text-text" : undefined}>
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.label, ...(crumb.href ? { item: `${origin}${crumb.href}` } : {}) })),
        }}
      />
    </nav>
  );
}
