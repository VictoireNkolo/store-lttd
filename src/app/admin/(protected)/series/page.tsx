import type { Metadata } from "next";
import { catalog } from "@/composition-root";
import type { TaxonomyLists } from "@/modules/catalog/ports/catalog-admin-queries";
import { DeleteItemButton } from "@/modules/catalog/adapters/ui/delete-item-button";
import { TaxonomyForm } from "@/modules/catalog/adapters/ui/taxonomy-form";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().admin.taxonomy.series.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Series = TaxonomyLists["series"][number];
type Brand = TaxonomyLists["brands"][number];

const text = () => getMessages().admin.taxonomy;
const visibilityOptions = () => (["published", "hidden"] as const).map((value) => ({ value, label: text().visibility[value] }));

function SeriesFields({ series, brands }: { series?: Series; brands: Brand[] }) {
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
      <CheckboxField name="featured" defaultChecked={series?.featured} label={fields.featured} />
    </>
  );
}

function BrandFields({ brand }: { brand?: Brand }) {
  const fields = text().fields;
  return (
    <>
      <TextField label={fields.name} name="name" defaultValue={brand?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={brand?.slug} required />
      <SelectField label={fields.status} name="status" defaultValue={brand?.status === "hidden" ? "hidden" : "published"} options={visibilityOptions()} />
      <CheckboxField name="showOnHome" defaultChecked={brand?.showOnHome} label={fields.showOnHome} />
      <TextAreaField label={fields.description} name="description" defaultValue={brand?.description} className="md:col-span-2" />
      <TextAreaField label={fields.links} name="links" defaultValue={brand?.links.join("\n")} className="md:col-span-2" />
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
            <ItemPanel summary={<span className="font-semibold">{text().add}</span>}>
              <TaxonomyForm entity="series" submitLabel={text().create}>
                <SeriesFields brands={lists.brands} />
              </TaxonomyForm>
            </ItemPanel>
          ) : null}
          {lists.series.map((series) => (
            <ItemPanel
              key={series.id}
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
              {canManage ? (
                <>
                  <TaxonomyForm entity="series" id={series.id} submitLabel={messages.common.save}>
                    <SeriesFields series={series} brands={lists.brands} />
                  </TaxonomyForm>
                  <DeleteItemButton entity="series" id={series.id} name={series.name} />
                </>
              ) : null}
            </ItemPanel>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text().add}</span>}>
              <TaxonomyForm entity="brand" submitLabel={text().create}>
                <BrandFields />
              </TaxonomyForm>
            </ItemPanel>
          ) : null}
          {lists.brands.map((brand) => (
            <ItemPanel
              key={brand.id}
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
              {canManage ? (
                <>
                  <TaxonomyForm entity="brand" id={brand.id} submitLabel={messages.common.save}>
                    <BrandFields brand={brand} />
                  </TaxonomyForm>
                  {brand.isPrimary ? null : <DeleteItemButton entity="brand" id={brand.id} name={brand.name} />}
                </>
              ) : null}
            </ItemPanel>
          ))}
        </div>
      )}
    </section>
  );
}
