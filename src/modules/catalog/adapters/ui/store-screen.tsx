import type { ReactNode } from "react";
import { storefront } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import { applyLock, parseStoreQuery, type LockedFilter } from "../../application/store-query";
import type { StorefrontCatalog } from "../../application/storefront-catalog";
import type { StoreListing, StoreQuery, StoreRestriction } from "../../application/storefront-types";
import { StoreView } from "./store-view";

export type SearchParams = Record<string, string | string[] | undefined>;

// The Store read the screen draws from.
export type StoreReader = Pick<StorefrontCatalog, "listing" | "filterTypeSlugs">;

type StoreScreenProps = {
  searchParams: SearchParams;
  lock: LockedFilter | null;
  // Products the page is limited to (campaign page): the filters only choose among them.
  restriction?: StoreRestriction;
  // The Store read; another one only for a signed preview, priced by the preview's rules.
  catalog?: StoreReader;
  basePath: string;
  heading: (context: { listing: StoreListing; query: StoreQuery }) => ReactNode;
};

// Reads the Store state from the URL, asks the server for the listing and draws it. Used by /store, the
// category pages, the series pages, the brand page (the lock is the filter the page imposes) and the campaign pages
// (restricted to the discounted products).
export async function StoreScreen({ searchParams, lock, restriction, catalog = storefront.catalog, basePath, heading }: StoreScreenProps) {
  const query = applyLock(parseStoreQuery(searchParams, await catalog.filterTypeSlugs()), lock);
  const listing = await catalog.listing(query, restriction);
  return <StoreView listing={listing} query={query} basePath={basePath} lock={lock} heading={heading({ listing, query })} />;
}

export function StoreHeading({ listing, query }: { listing: StoreListing; query: StoreQuery }) {
  const text = getMessages().store;
  const summary = query.search ? text.resultsFor.replace("{count}", String(listing.total)).replace("{term}", query.search) : text.results.replace("{count}", String(listing.total));
  return (
    <header className="flex flex-col gap-1">
      <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{text.title}</h1>
      <p className="text-muted" role="status">
        {summary}
      </p>
    </header>
  );
}
