import type { Metadata } from "next";
import { catalog, media } from "@/composition-root";
import type { TaxonomyLists } from "@/modules/catalog/ports/catalog-admin-queries";
import { reorderTaxonomyItemsAction } from "@/modules/catalog/adapters/in/next/taxonomy-actions";
import { DeleteCategoryButton } from "@/modules/catalog/adapters/ui/delete-category-button";
import { DeleteItemButton } from "@/modules/catalog/adapters/ui/delete-item-button";
import { TaxonomyForm } from "@/modules/catalog/adapters/ui/taxonomy-form";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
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

export const metadata: Metadata = { title: getMessages().admin.taxonomy.categories.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type CategoryType = TaxonomyLists["categoryTypes"][number];
type Category = TaxonomyLists["categories"][number];

const text = () => getMessages().admin.taxonomy;

function visibilityOptions() {
  return (["published", "hidden"] as const).map((value) => ({ value, label: text().visibility[value] }));
}

function TypeFields({ type }: { type?: CategoryType }) {
  const fields = text().fields;
  return (
    <>
      <TextField label={fields.name} name="name" defaultValue={type?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={type?.slug} required />
      <SelectField
        label={fields.assignment}
        name="assignment"
        defaultValue={type?.assignment ?? "multiple"}
        options={(["single", "multiple"] as const).map((value) => ({ value, label: text().assignment[value] }))}
      />
      <SelectField label={fields.status} name="status" defaultValue={type?.status === "hidden" ? "hidden" : "published"} options={visibilityOptions()} />
      <div className="flex flex-wrap gap-x-5 md:col-span-2">
        <SwitchField name="required" defaultChecked={type?.required} label={fields.required} />
        <SwitchField name="showInFilters" defaultChecked={type?.showInFilters ?? true} label={fields.showInFilters} />
        <SwitchField name="showInMenu" defaultChecked={type?.showInMenu} label={fields.showInMenu} />
        <SwitchField name="showOnHome" defaultChecked={type?.showOnHome} label={fields.showOnHome} />
      </div>
    </>
  );
}

type Images = Record<string, MediaSummary>;

const chosen = (images: Images, id: string | null | undefined): MediaSummary[] => (id && images[id] ? [images[id]] : []);

function CategoryFields({ category, lists, images, generatedCardUrl = null }: { category?: Category; lists: TaxonomyLists; images: Images; generatedCardUrl?: string | null }) {
  const fields = text().fields;
  const parents = lists.categories.filter((candidate) => candidate.parentId === null && candidate.id !== category?.id);
  const typeName = (typeId: string) => lists.categoryTypes.find((type) => type.id === typeId)?.name ?? "";
  return (
    <>
      <TextField label={fields.name} name="name" defaultValue={category?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={category?.slug} required />
      <SelectField label={fields.type} name="typeId" defaultValue={category?.typeId} required options={lists.categoryTypes.map((type) => ({ value: type.id, label: type.name }))} />
      <SelectField
        label={fields.parent}
        name="parentId"
        defaultValue={category?.parentId ?? ""}
        placeholder={fields.noParent}
        options={parents.map((parent) => ({ value: parent.id, label: `${typeName(parent.typeId)} · ${parent.name}` }))}
      />
      <SelectField
        label={fields.sizeChart}
        name="sizeChartId"
        defaultValue={category?.sizeChartId ?? ""}
        placeholder={fields.noSizeChart}
        options={lists.sizeCharts.map((chart) => ({ value: chart.id, label: chart.name }))}
      />
      <SelectField label={fields.status} name="status" defaultValue={category?.status === "hidden" ? "hidden" : "published"} options={visibilityOptions()} />
      <TextAreaField label={fields.description} name="description" defaultValue={category?.description} className="md:col-span-2" />
      <MediaPicker name="imageId" label={fields.tileImage} initial={chosen(images, category?.imageId)} multiple={false} kind="image" folder="pages" />
      <MediaPicker name="bannerId" label={fields.banner} initial={chosen(images, category?.bannerId)} multiple={false} kind="image" folder="pages" />
      <div className="flex flex-wrap gap-x-5 md:col-span-2">
        <SwitchField name="showInMenu" defaultChecked={category?.showInMenu ?? true} label={fields.showInMenu} />
        <SwitchField name="showOnHome" defaultChecked={category?.showOnHome} label={fields.showOnHome} />
      </div>
      <div className="md:col-span-2">
        <SeoFields
          title={category?.seoTitle ?? ""}
          description={category?.seoDescription ?? ""}
          image={chosen(images, category?.seoImageId)[0] ?? null}
          defaultTitle={`${category?.name ?? ""} | LTDD`}
          defaultDescription={category?.description ?? ""}
          generatedCardUrl={generatedCardUrl}
          generatedFrom="content"
        />
      </div>
    </>
  );
}

// Categories of the same type that can take over the products of a deleted one: never itself or one of its children.
function reassignTargets(categories: Category[], deleted: Category): { id: string; name: string }[] {
  return categories.filter((candidate) => candidate.typeId === deleted.typeId && candidate.id !== deleted.id && candidate.parentId !== deleted.id).map((candidate) => ({ id: candidate.id, name: candidate.name }));
}

export default async function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("categories", "read");
  const { onglet } = await searchParams;
  const active = onglet === "types" ? "types" : "categories";
  const messages = getMessages().admin;
  const canManage = can(actor.permissions, "categories", "manage");
  const lists = await catalog.taxonomyQueries.taxonomyLists();
  const imageIds = lists.categories.flatMap((item) => [item.imageId, item.bannerId, item.seoImageId]).filter((id): id is string => Boolean(id));
  const images: Images = Object.fromEntries((await media.library.summaries([...new Set(imageIds)])).map((summary) => [summary.id, summary]));
  // The card shared by a published category without share image (decision of 17 Dec 2026).
  const typeSlugs = new Map(lists.categoryTypes.map((type) => [type.id, type.slug]));
  const generatedCards = new Map(
    await Promise.all(lists.categories.map(async (category) => [category.id, await generatedShareCardPath("category", `${typeSlugs.get(category.typeId) ?? ""}/${category.slug}`)] as const)),
  );

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text().categories.title}</h1>
        <p className="mt-2 text-small text-muted">{text().categories.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text().categories.title}
        active={active}
        tabs={[
          { id: "categories", label: text().categories.categories, href: "/admin/categories" },
          { id: "types", label: text().categories.types, href: "/admin/categories?onglet=types" },
        ]}
      />

      {active === "types" ? (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text().add} title={text().add} primary>
              <TaxonomyForm entity="categoryType" submitLabel={text().create}>
                <TypeFields />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text().categories.types}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "categoryType")}
            items={lists.categoryTypes.map((type) => ({
              id: type.id,
              name: type.name,
              content: (
                <ItemDrawer
                  title={type.name}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span className="font-semibold">{type.name}</span>
                      <StatusBadge tone={PUBLICATION_TONES[type.status]}>{messages.status[type.status]}</StatusBadge>
                      <span className="text-caption text-muted">
                        {text().assignment[type.assignment]} · {text().categoriesCount.replace("{count}", String(type.categoryCount))}
                      </span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="categoryType" id={type.id} submitLabel={messages.common.save}>
                      <TypeFields type={type} />
                    </TaxonomyForm>
                    <DeleteItemButton entity="categoryType" id={type.id} name={type.name} />
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {canManage ? (
            <AddDrawer label={text().add} title={text().add} primary>
              <TaxonomyForm entity="category" submitLabel={text().create}>
                <CategoryFields lists={lists} images={images} />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          {lists.categoryTypes.map((type) => (
            <section key={type.id} className="flex flex-col gap-3" aria-labelledby={`type-${type.id}`}>
              <h2 id={`type-${type.id}`} className="font-heading text-h4 font-extrabold">
                {type.name}
              </h2>
              <SortableList
                label={type.name}
                disabled={!canManage}
                reorder={reorderTaxonomyItemsAction.bind(null, "category")}
                items={lists.categories
                  .filter((category) => category.typeId === type.id)
                  .map((category) => ({
                    id: category.id,
                    name: category.name,
                    content: (
                      <ItemDrawer
                        title={category.name}
                        readOnly={!canManage}
                        summary={
                          <>
                            <span className="font-semibold">
                              {category.parentId ? "↳ " : ""}
                              {category.name}
                            </span>
                            <StatusBadge tone={PUBLICATION_TONES[category.status]}>{messages.status[category.status]}</StatusBadge>
                            <span className="text-caption text-muted">{text().products.replace("{count}", String(category.productCount))}</span>
                          </>
                        }
                      >
                        <div className="flex flex-col gap-4">
                          <TaxonomyForm entity="category" id={category.id} submitLabel={messages.common.save}>
                            <CategoryFields category={category} lists={lists} images={images} generatedCardUrl={generatedCards.get(category.id)} />
                          </TaxonomyForm>
                          <DeleteCategoryButton id={category.id} name={category.name} productCount={category.productCount} targets={reassignTargets(lists.categories, category)} />
                        </div>
                      </ItemDrawer>
                    ),
                  }))}
              />
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
