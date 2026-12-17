import type { Metadata } from "next";
import { catalog, media } from "@/composition-root";
import type { TaxonomyLists } from "@/modules/catalog/ports/catalog-admin-queries";
import { reorderTaxonomyItemsAction } from "@/modules/catalog/adapters/in/next/taxonomy-actions";
import { DeleteItemButton } from "@/modules/catalog/adapters/ui/delete-item-button";
import { TaxonomyForm } from "@/modules/catalog/adapters/ui/taxonomy-form";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import { LOGO_KINDS } from "@/modules/media/application/media";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs } from "@/shared/ui/admin-tabs";
import { SwitchField } from "@/shared/ui/switch-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { AddDrawer, ItemDrawer } from "@/shared/ui/item-drawer";
import { generatedShareCardPath } from "@/modules/seo/adapters/in/next/share-card-response";
import { SeoFields } from "@/shared/ui/seo-fields";
import { SortableList } from "@/shared/ui/sortable-list";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().admin.taxonomy.series.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Series = TaxonomyLists["series"][number];
type Brand = TaxonomyLists["brands"][number];

const text = () => getMessages().admin.taxonomy;
const visibilityOptions = () => (["published", "hidden"] as const).map((value) => ({ value, label: text().visibility[value] }));

type Images = Record<string, MediaSummary>;

const chosen = (images: Images, id: string | null | undefined): MediaSummary[] => (id && images[id] ? [images[id]] : []);

function SeriesFields({ series, brands, images, generatedCardUrl = null }: { series?: Series; brands: Brand[]; images: Images; generatedCardUrl?: string | null }) {
  const fields = text().fields;
  return (
    <>
      <TextField label={fields.name} name="name" defaultValue={series?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={series?.slug} required />
      <SelectField label={fields.brand} name="brandId" defaultValue={series?.brandId} required options={brands.map((brand) => ({ value: brand.id, label: brand.name }))} />
      <SelectField
        label={fields.background}
        name="background"
        defaultValue={series?.background ?? "dark"}
        options={(["light", "dark"] as const).map((value) => ({ value, label: text().background[value] }))}
      />
      <TextField label={fields.collection} name="collection" defaultValue={series?.collection ?? ""} />
      <SelectField label={fields.status} name="status" defaultValue={series?.status === "hidden" ? "hidden" : "published"} options={visibilityOptions()} />
      <TextAreaField label={fields.description} name="description" defaultValue={series?.description} className="md:col-span-2" />
      <SwitchField name="featured" defaultChecked={series?.featured} label={fields.featured} />
      <div className="md:col-span-2">
        <MediaPicker name="visualId" label={fields.visual} initial={chosen(images, series?.visualId)} multiple={false} kind="image" folder="series" />
      </div>
      <div className="md:col-span-2">
        <SeoFields
          title={series?.seoTitle ?? ""}
          description={series?.seoDescription ?? ""}
          image={chosen(images, series?.seoImageId)[0] ?? null}
          defaultTitle={`${series?.name ?? ""} | LTDD`}
          defaultDescription={series?.description ?? ""}
          generatedCardUrl={generatedCardUrl}
          generatedFrom="content"
        />
      </div>
    </>
  );
}

function BrandFields({ brand, images, generatedCardUrl = null }: { brand?: Brand; images: Images; generatedCardUrl?: string | null }) {
  const fields = text().fields;
  return (
    <>
      <TextField label={fields.name} name="name" defaultValue={brand?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={brand?.slug} required />
      <SelectField label={fields.status} name="status" defaultValue={brand?.status === "hidden" ? "hidden" : "published"} options={visibilityOptions()} />
      <SwitchField name="showOnHome" defaultChecked={brand?.showOnHome} label={fields.showOnHome} />
      <TextAreaField label={fields.description} name="description" defaultValue={brand?.description} className="md:col-span-2" />
      <TextAreaField label={fields.links} name="links" defaultValue={brand?.links.join("\n")} className="md:col-span-2" />
      <MediaPicker name="logoLightId" label={fields.logoLight} initial={chosen(images, brand?.logoLightId)} multiple={false} kind={LOGO_KINDS} folder="brand" />
      <MediaPicker name="logoDarkId" label={fields.logoDark} initial={chosen(images, brand?.logoDarkId)} multiple={false} kind={LOGO_KINDS} folder="brand" />
      <div className="md:col-span-2">
        <MediaPicker name="bannerId" label={fields.banner} initial={chosen(images, brand?.bannerId)} multiple={false} kind="image" folder="pages" />
      </div>
      <div className="md:col-span-2">
        <SeoFields
          title={brand?.seoTitle ?? ""}
          description={brand?.seoDescription ?? ""}
          image={chosen(images, brand?.seoImageId)[0] ?? null}
          defaultTitle={`${brand?.name ?? ""} | LTDD`}
          defaultDescription={brand?.description ?? ""}
          generatedCardUrl={generatedCardUrl}
          generatedFrom="content"
        />
      </div>
    </>
  );
}

export default async function SeriesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("series", "read");
  const { onglet } = await searchParams;
  const active = onglet === "marques" ? "marques" : "series";
  const messages = getMessages().admin;
  const canManage = can(actor.permissions, "series", "manage");
  const lists = await catalog.taxonomyQueries.taxonomyLists();
  const imageIds = [
    ...lists.series.flatMap((item) => [item.visualId, item.seoImageId]),
    ...lists.brands.flatMap((item) => [item.logoLightId, item.logoDarkId, item.bannerId, item.seoImageId]),
  ].filter((id): id is string => Boolean(id));
  const images: Images = Object.fromEntries((await media.library.summaries([...new Set(imageIds)])).map((summary) => [summary.id, summary]));
  // The card shared by a published series or brand without share image (decision of 17 Dec 2026).
  const [seriesCards, brandCards] = await Promise.all([
    Promise.all(lists.series.map(async (item) => [item.id, await generatedShareCardPath("series", item.slug)] as const)).then((pairs) => new Map(pairs)),
    Promise.all(lists.brands.map(async (item) => [item.id, await generatedShareCardPath("brand", item.slug)] as const)).then((pairs) => new Map(pairs)),
  ]);
  const brandName = (id: string) => lists.brands.find((brand) => brand.id === id)?.name ?? "";

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text().series.title}</h1>
        <p className="mt-2 text-small text-muted">{text().series.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text().series.title}
        active={active}
        tabs={[
          { id: "series", label: text().series.series, href: "/admin/series" },
          { id: "marques", label: text().series.brands, href: "/admin/series?onglet=marques" },
        ]}
      />

      {active === "series" ? (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text().add} title={text().add} primary>
              <TaxonomyForm entity="series" submitLabel={text().create}>
                <SeriesFields brands={lists.brands} images={images} />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text().series.series}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "series")}
            items={lists.series.map((series) => ({
              id: series.id,
              name: series.name,
              content: (
                <ItemDrawer
                  title={series.name}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span className="font-semibold">{series.name}</span>
                      <StatusBadge tone={PUBLICATION_TONES[series.status]}>{messages.status[series.status]}</StatusBadge>
                      <span className="text-caption text-muted">
                        {brandName(series.brandId)} · {text().products.replace("{count}", String(series.productCount))}
                      </span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="series" id={series.id} submitLabel={messages.common.save}>
                      <SeriesFields series={series} brands={lists.brands} images={images} generatedCardUrl={seriesCards.get(series.id)} />
                    </TaxonomyForm>
                    <DeleteItemButton entity="series" id={series.id} name={series.name} />
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text().add} title={text().add} primary>
              <TaxonomyForm entity="brand" submitLabel={text().create}>
                <BrandFields images={images} />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text().series.brands}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "brand")}
            items={lists.brands.map((brand) => ({
              id: brand.id,
              name: brand.name,
              content: (
                <ItemDrawer
                  title={brand.name}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span className="font-semibold">{brand.name}</span>
                      {brand.isPrimary ? <StatusBadge tone="primary">{text().primaryBrand}</StatusBadge> : null}
                      <StatusBadge tone={PUBLICATION_TONES[brand.status]}>{messages.status[brand.status]}</StatusBadge>
                      <span className="text-caption text-muted">
                        {text().seriesCount.replace("{count}", String(brand.seriesCount))} · {text().products.replace("{count}", String(brand.productCount))}
                      </span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="brand" id={brand.id} submitLabel={messages.common.save}>
                      <BrandFields brand={brand} images={images} generatedCardUrl={brandCards.get(brand.id)} />
                    </TaxonomyForm>
                    {brand.isPrimary ? null : <DeleteItemButton entity="brand" id={brand.id} name={brand.name} />}
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      )}
    </section>
  );
}
