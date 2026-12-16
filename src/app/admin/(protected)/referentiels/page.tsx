import type { Metadata } from "next";
import { catalog } from "@/composition-root";
import { SizeGuideEditor } from "@/modules/catalog/adapters/ui/size-guide-editor";
import { DeleteItemButton } from "@/modules/catalog/adapters/ui/delete-item-button";
import { reorderTaxonomyItemsAction } from "@/modules/catalog/adapters/in/next/taxonomy-actions";
import { TaxonomyForm } from "@/modules/catalog/adapters/ui/taxonomy-form";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { EMPTY_RICH_DOC } from "@/shared/kernel/rich-text";
import { AdminTabs } from "@/shared/ui/admin-tabs";
import { AddDrawer, ItemDrawer } from "@/shared/ui/item-drawer";
import { SortableList } from "@/shared/ui/sortable-list";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { RichTextField } from "@/shared/ui/rich-text-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().admin.taxonomy.referentials.title };

const TABS = ["couleurs", "grilles", "caracteristiques"] as const;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ReferentialsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("products", "read");
  const { onglet } = await searchParams;
  const active = TABS.find((tab) => tab === onglet) ?? "couleurs";
  const messages = getMessages().admin;
  const text = messages.taxonomy;
  const fields = text.fields;
  const canManage = can(actor.permissions, "products", "manage");
  const lists = await catalog.taxonomyQueries.taxonomyLists();

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.referentials.title}</h1>
        <p className="mt-2 text-small text-muted">{text.referentials.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text.referentials.title}
        active={active}
        tabs={[
          { id: "couleurs", label: text.referentials.colors, href: "/admin/referentiels" },
          { id: "grilles", label: text.referentials.sizeCharts, href: "/admin/referentiels?onglet=grilles" },
          { id: "caracteristiques", label: text.referentials.attributes, href: "/admin/referentiels?onglet=caracteristiques" },
        ]}
      />

      {active === "couleurs" ? (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text.add} title={text.add} primary>
              <TaxonomyForm entity="color" submitLabel={text.create}>
                <TextField label={fields.name} name="name" required />
                <TextField label={fields.code} name="code" required />
                <TextField label={fields.hex} name="hex" type="color" defaultValue="#0B0B0C" required />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text.referentials.colors}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "color")}
            items={lists.colors.map((color) => ({
              id: color.id,
              name: color.name,
              content: (
                <ItemDrawer
                  title={color.name}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span aria-hidden="true" className="size-6 rounded-pill border border-border" style={{ backgroundColor: color.hex }} />
                      <span className="font-semibold">{color.name}</span>
                      <span className="text-caption text-muted">
                        {color.code} · {color.hex} · {text.usage.replace("{count}", String(color.usage))}
                      </span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="color" id={color.id} submitLabel={messages.common.save}>
                      <TextField label={fields.name} name="name" defaultValue={color.name} required />
                      <TextField label={fields.code} name="code" defaultValue={color.code} required />
                      <TextField label={fields.hex} name="hex" type="color" defaultValue={color.hex} required />
                    </TaxonomyForm>
                    <DeleteItemButton entity="color" id={color.id} name={color.name} />
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      ) : null}

      {active === "grilles" ? (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text.add} title={text.add} primary>
              <TaxonomyForm entity="sizeChart" submitLabel={text.create}>
                <TextField label={fields.name} name="name" required />
                <TextField label={fields.slug} name="slug" required />
                <TextField label={fields.sizes} name="sizes" required className="md:col-span-2" />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text.referentials.sizeCharts}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "sizeChart")}
            items={lists.sizeCharts.map((chart) => ({
              id: chart.id,
              name: chart.name,
              content: (
                <ItemDrawer
                  title={chart.name}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span className="font-semibold">{chart.name}</span>
                      <span className="text-caption text-muted">
                        {chart.sizes.join(" · ")} · {text.usage.replace("{count}", String(chart.usage))} ·{" "}
                        {chart.guide || chart.guideText
                          ? [chart.guide ? text.referentials.guideRows.replace("{count}", String(chart.guide.rows.length)) : null, chart.guideText ? text.referentials.guideText : null].filter(Boolean).join(" · ")
                          : text.referentials.noGuide}
                      </span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="sizeChart" id={chart.id} submitLabel={messages.common.save}>
                      <TextField label={fields.name} name="name" defaultValue={chart.name} required />
                      <TextField label={fields.slug} name="slug" defaultValue={chart.slug} required />
                      <TextField label={fields.sizes} name="sizes" defaultValue={chart.sizes.join(", ")} required className="md:col-span-2" />
                      <RichTextField name="guideText" label={text.guide.textLabel} initial={chart.guideText ?? EMPTY_RICH_DOC} />
                      <p className="-mt-2 text-small text-muted md:col-span-2">{text.guide.textHint}</p>
                      <SizeGuideEditor initial={chart.guide} sizes={chart.sizes} />
                    </TaxonomyForm>
                    <DeleteItemButton entity="sizeChart" id={chart.id} name={chart.name} />
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      ) : null}

      {active === "caracteristiques" ? (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <AddDrawer label={text.add} title={text.add} primary>
              <TaxonomyForm entity="attribute" submitLabel={text.create}>
                <TextField label={fields.label} name="label" required />
                <TextField label={fields.key} name="key" required />
              </TaxonomyForm>
            </AddDrawer>
          ) : null}
          <SortableList
            label={text.referentials.attributes}
            disabled={!canManage}
            reorder={reorderTaxonomyItemsAction.bind(null, "attribute")}
            items={lists.attributes.map((attribute) => ({
              id: attribute.id,
              name: attribute.label,
              content: (
                <ItemDrawer
                  title={attribute.label}
                  readOnly={!canManage}
                  summary={
                    <>
                      <span className="font-semibold">{attribute.label}</span>
                      <span className="text-caption text-muted">{attribute.key}</span>
                    </>
                  }
                >
                  <div className="flex flex-col gap-4">
                    <TaxonomyForm entity="attribute" id={attribute.id} submitLabel={messages.common.save}>
                      <TextField label={fields.label} name="label" defaultValue={attribute.label} required />
                      <TextField label={fields.key} name="key" defaultValue={attribute.key} required />
                    </TaxonomyForm>
                    <DeleteItemButton entity="attribute" id={attribute.id} name={attribute.label} />
                  </div>
                </ItemDrawer>
              ),
            }))}
          />
        </div>
      ) : null}
    </section>
  );
}
