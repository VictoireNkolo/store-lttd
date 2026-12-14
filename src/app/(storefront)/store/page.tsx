import type { Metadata } from "next";
import { storefront } from "@/composition-root";
import { StoreHeading, StoreScreen, type SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { BannerBlock } from "@/modules/content/adapters/ui/storefront/banner-block";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { JsonLd } from "@/modules/seo/adapters/ui/json-ld";
import { breadcrumbSchema } from "@/modules/seo/application/structured-data";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({ path: "/store", name: getMessages().store.title });
}

export default async function StorePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, banners] = await Promise.all([searchParams, storefront.content.bannersFor("store")]);
  const banner = banners[0];

  const text = getMessages().store;

  return (
    <>
      <JsonLd data={breadcrumbSchema(appOrigin(), [{ label: text.home, path: "/" }, { label: text.title }])} />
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
    </>
  );
}
