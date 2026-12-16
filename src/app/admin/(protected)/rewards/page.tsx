import type { Metadata } from "next";
import Link from "next/link";
import { media, pages, rewards } from "@/composition-root";
import { bulkAwardsAction, deleteAwardAction, deleteAwardCategoryAction, reorderAwardsAction, saveAwardAction, saveAwardCategoryAction } from "@/modules/rewards/adapters/in/next/award-actions";
import { AWARD_SORT_FIELDS, AWARD_STATUSES, DEFAULT_AWARD_SORT, filterAndSortAwards, type AwardSortField } from "@/modules/rewards/application/award-list";
import { AWARD_LAUREATES, missingFields, type Award } from "@/modules/rewards/application/award";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { CheckboxList } from "@/shared/ui/checkbox-list";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { ManagedList } from "@/shared/ui/managed-list";
import { PublicationBulkBar } from "@/shared/ui/publication-bulk-bar";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { RichTextField } from "@/shared/ui/rich-text-field";
import { SelectField } from "@/shared/ui/select-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { SortBar } from "@/shared/ui/sort-header";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.rewards.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TONES: Record<Award["status"], StatusTone> = { draft: "neutral", published: "success", hidden: "outline" };
const PATH = "/admin/rewards";
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

type Images = Record<string, MediaSummary>;
type Categories = Awaited<ReturnType<typeof rewards.queries.categories>>;
type Products = Awaited<ReturnType<typeof rewards.products.listAll>>;

function AwardFields({ award, categories, images, products }: { award?: Award; categories: Categories; images: Images; products: Products }) {
  const text = getMessages().contentPages.admin.rewards;
  const fields = text.fields;
  const pick = (ids: (string | null | undefined)[]) => ids.flatMap((id) => (id && images[id] ? [images[id] as MediaSummary] : []));
  return (
    <>
      {award ? <input type="hidden" name="id" value={award.id} /> : null}
      <TextField label={fields.name} name="name" defaultValue={award?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={award?.slug} required />
      <TextField label={fields.event} name="event" defaultValue={award?.event} required />
      <TextField label={fields.organizer} name="organizer" defaultValue={award?.organizer} required />
      <SelectField
        label={fields.category}
        name="categoryId"
        defaultValue={award?.categoryId ?? ""}
        required
        placeholder=""
        options={categories.filter((category) => category.status === "published" || category.id === award?.categoryId).map((category) => ({ value: category.id, label: category.name }))}
      />
      <TextField label={fields.year} name="year" type="number" min={1900} max={2100} defaultValue={award?.year ?? new Date().getFullYear()} required />
      <SelectField label={fields.month} name="month" defaultValue={award?.month ? String(award.month) : ""} placeholder={fields.noMonth} options={text.months.map((label, index) => ({ value: String(index + 1), label }))} />
      <TextField label={fields.location} name="location" defaultValue={award?.location} />
      <SelectField label={fields.laureate} name="laureate" defaultValue={award?.laureate ?? "brand"} options={AWARD_LAUREATES.map((value) => ({ value, label: text.laureates[value] }))} />
      <TextField label={fields.externalLink} name="externalLink" type="url" defaultValue={award?.externalLink ?? ""} placeholder="https://" />
      <RichTextField name="presentation" label={fields.presentation} initial={award?.presentation ?? { type: "doc", content: [] }} />
      <div className="md:col-span-2">
        <MediaPicker name="photoId" label={`${fields.photo} *`} initial={pick([award?.photoId])} multiple={false} kind="image" />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="trophyPhotoId" label={`${fields.trophyPhoto} *`} initial={pick([award?.trophyPhotoId])} multiple={false} kind="image" />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="certificateId" label={`${fields.certificate} *`} initial={pick([award?.certificateId])} multiple={false} />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="ceremonyPhotoIds" label={`${fields.ceremonyPhotos} *`} initial={pick(award?.ceremonyPhotoIds ?? [])} kind="image" />
      </div>
      <CheckboxList name="productIds" label={fields.products} items={products.map((product) => ({ id: product.id, label: `${product.name} (${product.ref})` }))} selected={award?.productIds ?? []} />
      <SelectField label={fields.status} name="status" defaultValue={award?.status ?? "draft"} options={(["draft", "published", "hidden"] as const).map((value) => ({ value, label: text.status[value] }))} />
      <CheckboxField name="showOnHome" defaultChecked={award?.showOnHome ?? false} label={fields.showOnHome} />
      <div className="md:col-span-2">
        <SeoFields
          title={award?.seoTitle ?? ""}
          description={award?.seoDescription ?? ""}
          image={award?.seoImageId ? (images[award.seoImageId] ?? null) : null}
          defaultTitle={`${award?.name ?? ""} | LTDD`}
          defaultDescription={award?.event ?? ""}
        />
      </div>
    </>
  );
}

export default async function RewardsAdminPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("rewards", "read");
  const canManage = can(actor.permissions, "rewards", "manage");
  const text = getMessages().contentPages.admin.rewards;
  const tools = getMessages().adminTools.rewards;
  const common = getMessages().admin.common;
  const raw = await searchParams;
  const active = first(raw.onglet) === "categories" ? "categories" : "awards";
  const search = first(raw.q).trim();
  const status = AWARD_STATUSES.find((candidate) => candidate === single(raw.statut));
  const categoryFilter = single(raw.categorie);
  const sort = parseSort<AwardSortField>(raw, AWARD_SORT_FIELDS, DEFAULT_AWARD_SORT);

  const [categories, found, products, settingsPage] = await Promise.all([rewards.queries.categories(), rewards.queries.list({ search: search || undefined }), rewards.products.listAll(), pages.queries.findBySlug("rewards")]);
  const list = filterAndSortAwards(found, { status, categoryId: categoryFilter, sort });
  // The manual order of the page is changed in the list shown in that order, with no filter: any other view would reorder a part of it.
  const canReorder = canManage && sort.field === DEFAULT_AWARD_SORT.field && sort.direction === DEFAULT_AWARD_SORT.direction && !search && !status && !categoryFilter;
  const href = (changes: Record<string, string | undefined>) => listHref(PATH, raw, changes);
  const sortHref = (field: string) => {
    const next = nextSort(sort, field as AwardSortField);
    return href({ tri: next.field, sens: next.direction });
  };
  const chips = [
    search ? filterChip("q", common.search, search, href({ q: undefined })) : null,
    status ? filterChip("statut", text.fields.status, text.status[status], href({ statut: undefined })) : null,
    categoryFilter ? filterChip("categorie", text.fields.category, categories.find((category) => category.id === categoryFilter)?.name ?? "", href({ categorie: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);
  const ids = list.flatMap((award) => [award.photoId, award.trophyPhotoId, award.certificateId, award.seoImageId, ...award.ceremonyPhotoIds]).filter((id): id is string => Boolean(id));
  const summaries = await media.library.summaries([...new Set(ids)]);
  const images: Images = Object.fromEntries(summaries.map((summary) => [summary.id, summary]));

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
        {settingsPage ? (
          <Link href={`/admin/pages/${settingsPage.id}`} className="mt-2 inline-block text-small underline underline-offset-2">
            {text.pageSettings}
          </Link>
        ) : null}
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={text.title}
        active={active}
        tabs={[
          { id: "awards", label: text.tabs.awards, href: "/admin/rewards" },
          { id: "categories", label: text.tabs.categories, href: "/admin/rewards?onglet=categories" },
        ]}
      />

      {active === "awards" ? (
        <div className="flex flex-col gap-3">
          <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
            {single(raw.tri) ? (
              <>
                <input type="hidden" name="tri" value={sort.field} />
                <input type="hidden" name="sens" value={sort.direction} />
              </>
            ) : null}
            <ListSearch label={common.search} placeholder={text.searchPlaceholder} />
            <SelectField label={text.fields.status} name="statut" defaultValue={status ?? ""} placeholder={common.all} options={AWARD_STATUSES.map((value) => ({ value, label: text.status[value] }))} />
            <SelectField label={text.fields.category} name="categorie" defaultValue={categoryFilter ?? ""} placeholder={common.all} options={categories.map((category) => ({ value: category.id, label: category.name }))} />
            <div className="flex gap-2 xl:justify-end">
              <button type="submit" className={buttonClasses("outline")}>
                {common.filter}
              </button>
            </div>
          </form>
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
              <ActionForm action={saveAwardAction} submitLabel={text.create} variant="primary">
                <AwardFields categories={categories} images={images} products={products} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined, categorie: undefined })} />
          <SortBar columns={AWARD_SORT_FIELDS.map((field) => ({ field, label: tools.columns[field] }))} current={sort} hrefFor={sortHref} />
          <p className="text-small text-muted" aria-live="polite">
            {common.results.replace("{count}", String(list.length))}
          </p>
          {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
          <ManagedList
            label={text.title}
            canManage={canManage}
            reorder={canReorder ? reorderAwardsAction : undefined}
            bulkBar={<PublicationBulkBar labels={tools.bulk} run={bulkAwardsAction} />}
            rows={list.map((award) => {
              const incomplete = missingFields(award).length;
              return {
                id: award.id,
                name: award.name,
                content: (
                  <ItemPanel
                    summary={
                      <>
                        <span className="font-semibold">{award.name}</span>
                        <StatusBadge tone={TONES[award.status]}>{text.status[award.status]}</StatusBadge>
                        <span className="text-caption text-muted">
                          {award.year} · {award.categoryName ?? "—"}
                        </span>
                        {incomplete > 0 ? <StatusBadge tone="danger">{text.toComplete.replace("{count}", String(incomplete))}</StatusBadge> : null}
                        {award.showOnHome ? <StatusBadge tone="outline">{text.onHome}</StatusBadge> : null}
                      </>
                    }
                  >
                    {canManage ? (
                      <>
                        <ActionForm action={saveAwardAction} submitLabel={common.save}>
                          <AwardFields award={award} categories={categories} images={images} products={products} />
                        </ActionForm>
                        <ActionButton
                          action={deleteAwardAction}
                          label={text.delete}
                          fields={{ id: award.id }}
                          variant="ghost"
                          confirm={{ title: text.deleteConfirm.title, message: text.deleteConfirm.message.replace("{name}", award.name), confirmLabel: text.deleteConfirm.confirm }}
                        />
                      </>
                    ) : (
                      <p className="text-small text-muted">{award.event}</p>
                    )}
                  </ItemPanel>
                ),
              };
            })}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.categories.add}</span>}>
              <ActionForm action={saveAwardCategoryAction} submitLabel={text.create} variant="primary" resetOnSuccess>
                <TextField label={text.categories.name} name="name" required />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {categories.map((category) => (
            <ItemPanel
              key={category.id}
              summary={
                <>
                  <span className="font-semibold">{category.name}</span>
                  <StatusBadge tone={category.status === "hidden" ? "outline" : "success"}>{category.status === "hidden" ? text.categories.hidden : text.categories.published}</StatusBadge>
                  <span className="text-caption text-muted">{text.categories.count.replace("{count}", String(category.awardCount))}</span>
                </>
              }
            >
              {canManage ? (
                <>
                  <ActionForm action={saveAwardCategoryAction} submitLabel={common.save}>
                    <input type="hidden" name="id" value={category.id} />
                    <TextField label={text.categories.name} name="name" defaultValue={category.name} required />
                    <SelectField label={text.categories.status} name="status" defaultValue={category.status} options={(["published", "hidden"] as const).map((value) => ({ value, label: text.categories[value] }))} />
                  </ActionForm>
                  <ActionButton
                    action={deleteAwardCategoryAction}
                    label={text.delete}
                    fields={{ id: category.id }}
                    variant="ghost"
                    confirm={{ title: text.categories.deleteConfirm.title, message: text.categories.deleteConfirm.message.replace("{name}", category.name), confirmLabel: text.categories.deleteConfirm.confirm }}
                  />
                </>
              ) : null}
            </ItemPanel>
          ))}
        </div>
      )}
    </section>
  );
}
