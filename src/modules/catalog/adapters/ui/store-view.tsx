import Link from "next/link";
import type { ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { toSearchParams, withoutLock, type LockedFilter } from "../../application/store-query";
import type { StoreListing, StoreQuery } from "../../application/storefront-types";
import { ProductCard } from "./product-card";
import { StoreFilters } from "./store-filters";

type StoreViewProps = {
  listing: StoreListing;
  // The query with the filter imposed by the page already applied.
  query: StoreQuery;
  basePath: string;
  lock: LockedFilter | null;
  // Heading block (Store title, category header, series banner…).
  heading: ReactNode;
};

function pageHref(basePath: string, query: StoreQuery, lock: LockedFilter | null, page: number): string {
  const params = toSearchParams({ ...withoutLock(query, lock), page });
  return params.size > 0 ? `${basePath}?${params}` : basePath;
}

// The Store grid with its filters (FO-03): server-rendered from the URL, so the state is shareable.
export function StoreView({ listing, query, basePath, lock, heading }: StoreViewProps) {
  const text = getMessages().store;

  return (
    <div className="flex flex-col gap-6 py-6">
      {heading}
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <StoreFilters query={query} basePath={basePath} lock={lock} definitions={listing.definitions} facets={listing.facets} colors={listing.colors} sizes={listing.sizes} total={listing.total} sort={listing.sort} />
        </div>
        <section className="flex flex-col gap-6 lg:col-span-3" aria-label={text.title}>
          {listing.items.length > 0 ? (
            <>
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="product-grid">
                {listing.items.map((product, index) => (
                  <li key={product.id}>
                    <ProductCard product={product} index={index % listing.pageSize} priority={index < 4} />
                  </li>
                ))}
              </ul>
              <div className="flex flex-col items-center gap-3">
                <p className="text-small text-muted">{text.shown.replace("{shown}", String(listing.items.length)).replace("{total}", String(listing.total))}</p>
                {listing.hasMore ? (
                  <Link href={pageHref(basePath, query, lock, listing.page + 1)} scroll={false} prefetch={false} className={buttonClasses("outline")}>
                    {text.more}
                  </Link>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-start gap-4 rounded-m border border-border bg-surface p-5" data-testid="empty-store">
              <h2 className="font-display text-h2 uppercase">{text.empty.title}</h2>
              <p className="text-muted">{text.empty.text}</p>
              <Link href={pageHref(basePath, { ...query, categories: {}, brands: [], series: [], sizes: [], colors: [], priceMin: null, priceMax: null, inStock: false, onSale: false, selection: null, search: "" }, lock, 1)} className={buttonClasses("outline")}>
                {text.empty.clear}
              </Link>
              {listing.suggestions.length > 0 ? (
                <div className="flex w-full flex-col gap-3">
                  <h3 className="font-heading text-h4 font-extrabold uppercase">{text.empty.suggestions}</h3>
                  <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {listing.suggestions.map((product) => (
                      <li key={product.id}>
                        <ProductCard product={product} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
