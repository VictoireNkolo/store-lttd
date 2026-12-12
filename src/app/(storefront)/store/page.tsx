import type { Metadata } from "next";
import { storefront } from "@/composition-root";
import { StoreHeading, StoreScreen, type SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { BannerBlock } from "@/modules/content/adapters/ui/storefront/banner-block";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().store.title, alternates: { canonical: "/store" } };

export default async function StorePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, banners] = await Promise.all([searchParams, storefront.content.bannersFor("store")]);
  const banner = banners[0];

  return (
    <StoreScreen
      searchParams={params}
      lock={null}
      basePath="/store"
      heading={({ listing, query }) => (
        <div className="flex flex-col gap-4">
          {banner ? <BannerBlock banner={banner} priority /> : null}
          <StoreHeading listing={listing} query={query} />
        </div>
      )}
    />
  );
}
