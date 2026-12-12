import type { Metadata } from "next";
import Link from "next/link";
import { media, pages, rewards } from "@/composition-root";
import { deleteAwardAction, deleteAwardCategoryAction, moveAwardAction, saveAwardAction, saveAwardCategoryAction } from "@/modules/rewards/adapters/in/next/award-actions";
import { AWARD_LAUREATES, missingFields, type Award } from "@/modules/rewards/application/award";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { CheckboxList } from "@/shared/ui/checkbox-list";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { RichTextField } from "@/shared/ui/rich-text-field";
import { SelectField } from "@/shared/ui/select-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.rewards.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TONES: Record<Award["status"], StatusTone> = { draft: "neutral", published: "success", hidden: "outline" };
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
        <MediaPicker name="photoId" label={`${fields.photo} *`} initial={pick([award?.photoId])} multiple={false} kind="image" folder="other" />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="trophyPhotoId" label={`${fields.trophyPhoto} *`} initial={pick([award?.trophyPhotoId])} multiple={false} kind="image" folder="other" />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="certificateId" label={`${fields.certificate} *`} initial={pick([award?.certificateId])} multiple={false} folder="other" />
      </div>
      <div className="md:col-span-2">
        <MediaPicker name="ceremonyPhotoIds" label={`${fields.ceremonyPhotos} *`} initial={pick(award?.ceremonyPhotoIds ?? [])} kind="image" folder="other" />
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
  const common = getMessages().admin.common;
  const raw = await searchParams;
  const active = first(raw.onglet) === "categories" ? "categories" : "awards";
  const search = first(raw.q).trim();

  const [categories, list, products, settingsPage] = await Promise.all([rewards.queries.categories(), rewards.queries.list({ search: search || undefined }), rewards.products.listAll(), pages.queries.findBySlug("rewards")]);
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
          <form method="get" role="search" className="flex flex-wrap items-end gap-3">
            <TextField label={common.search} name="q" defaultValue={search} placeholder={text.searchPlaceholder} className="min-w-64" />
            <Button type="submit" variant="outline">
              {common.search}
            </Button>
          </form>
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
              <ActionForm action={saveAwardAction} submitLabel={text.create} variant="primary">
                <AwardFields categories={categories} images={images} products={products} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
          {list.map((award) => {
            const incomplete = missingFields(award).length;
            return (
              <div key={award.id} className="flex items-start gap-2">
                {canManage ? (
                  <div className="flex flex-col">
                    <ActionButton action={moveAwardAction} label="↑" ariaLabel={text.moveUp.replace("{name}", award.name)} fields={{ id: award.id, direction: "up" }} variant="ghost" />
                    <ActionButton action={moveAwardAction} label="↓" ariaLabel={text.moveDown.replace("{name}", award.name)} fields={{ id: award.id, direction: "down" }} variant="ghost" />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1">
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
                </div>
              </div>
            );
          })}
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
