import type { Metadata } from "next";
import Link from "next/link";
import { ambassadors, media, pages } from "@/composition-root";
import { bulkAmbassadorsAction, deleteAmbassadorAction, reorderAmbassadorsAction, saveAmbassadorAction } from "@/modules/ambassadors/adapters/in/next/ambassador-actions";
import { displayStatusOf, type Ambassador } from "@/modules/ambassadors/application/ambassador";
import { AMBASSADOR_SORT_FIELDS, AMBASSADOR_STATUS_FILTERS, DEFAULT_AMBASSADOR_SORT, filterAndSortAmbassadors, type AmbassadorSortField } from "@/modules/ambassadors/application/ambassador-list";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { ConsentDocumentField, type ConsentDocumentView } from "@/modules/ambassadors/adapters/ui/consent-document-field";
import { MAX_UPLOAD_BYTES } from "@/modules/media/application/upload-policy";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { toDateInput } from "@/shared/http/form-schemas";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { CheckboxList } from "@/shared/ui/checkbox-list";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { ManagedList } from "@/shared/ui/managed-list";
import { PublicationBulkBar } from "@/shared/ui/publication-bulk-bar";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { RepeatableRows } from "@/shared/ui/repeatable-rows";
import { SelectField } from "@/shared/ui/select-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { SortBar } from "@/shared/ui/sort-header";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

const PATH = "/admin/ambassadeurs";

export const metadata: Metadata = { title: getMessages().contentPages.admin.ambassadors.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TONES: Record<string, StatusTone> = { draft: "neutral", published: "success", hidden: "outline", rightsExpired: "danger" };
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Douala" });
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

type Images = Record<string, MediaSummary>;
type Products = Awaited<ReturnType<typeof ambassadors.products.listAll>>;

function AmbassadorFields({ ambassador, images, documents, products }: { ambassador?: Ambassador; images: Images; documents: Record<string, ConsentDocumentView>; products: Products }) {
  const text = getMessages().contentPages.admin.ambassadors;
  const fields = text.fields;
  const pick = (ids: (string | null | undefined)[]) => ids.flatMap((id) => (id && images[id] ? [images[id] as MediaSummary] : []));
  return (
    <>
      {ambassador ? <input type="hidden" name="id" value={ambassador.id} /> : null}
      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.profile}</h3>
      <TextField label={fields.name} name="name" defaultValue={ambassador?.name} required />
      <TextField label={fields.nickname} name="nickname" defaultValue={ambassador?.nickname} />
      <TextField label={fields.slug} name="slug" defaultValue={ambassador?.slug} required />
      <TextField label={fields.profile} name="profile" defaultValue={ambassador?.profile} />
      <div className="md:col-span-2">
        <MediaPicker name="portraitId" label={fields.portrait} initial={pick([ambassador?.portraitId])} multiple={false} kind="image" />
      </div>
      <TextAreaField label={fields.bio} name="bio" defaultValue={ambassador?.bio} className="md:col-span-2" />
      <TextField label={fields.instagram} name="instagram" defaultValue={ambassador?.instagram} />
      <TextField label={fields.tiktok} name="tiktok" defaultValue={ambassador?.tiktok} />
      <TextAreaField label={fields.otherLinks} name="otherLinks" defaultValue={ambassador?.otherLinks.join("\n")} className="md:col-span-2" />
      <TextField label={fields.lookCaption} name="lookCaption" defaultValue={ambassador?.lookCaption} className="md:col-span-2" />

      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.gallery}</h3>
      <div className="md:col-span-2">
        <MediaPicker name="galleryIds" label={fields.gallery} initial={pick(ambassador?.galleryIds ?? [])} kind="image" />
      </div>
      <RepeatableRows
        name="videos"
        label={fields.videos}
        fields={[
          { key: "url", label: fields.videoUrl, type: "url" },
          { key: "caption", label: fields.videoCaption },
        ]}
        initial={ambassador?.videos ?? []}
        addLabel={text.addVideo}
        removeLabel={text.removeRow}
      />

      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.products}</h3>
      <CheckboxList name="productIds" label={fields.products} items={products.map((product) => ({ id: product.id, label: `${product.name} (${product.ref})` }))} selected={ambassador?.productIds ?? []} />

      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.campaigns}</h3>
      <RepeatableRows
        name="campaigns"
        label={fields.campaigns}
        fields={[
          { key: "title", label: fields.campaignTitle },
          { key: "period", label: fields.campaignPeriod },
          { key: "text", label: fields.campaignText },
        ]}
        initial={ambassador?.campaigns ?? []}
        addLabel={text.addCampaign}
        removeLabel={text.removeRow}
      />

      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.consent}</h3>
      <p className="text-small text-muted md:col-span-2">{text.consentHint}</p>
      <TextField label={fields.consentDate} name="consentDate" type="date" defaultValue={toDateInput(ambassador?.consentDate ?? null)} />
      <TextField label={fields.consentEndDate} name="consentEndDate" type="date" defaultValue={toDateInput(ambassador?.consentEndDate ?? null)} />
      <div className="md:col-span-2">
        <ConsentDocumentField name="consentDocumentId" maxBytes={MAX_UPLOAD_BYTES} current={ambassador?.consentDocumentId ? (documents[ambassador.consentDocumentId] ?? null) : null} />
      </div>

      <h3 className="font-heading text-h4 font-extrabold md:col-span-2">{text.sections.display}</h3>
      <SelectField label={fields.status} name="status" defaultValue={ambassador?.status ?? "draft"} options={(["draft", "published", "hidden"] as const).map((value) => ({ value, label: text.status[value] }))} />
      <CheckboxField name="showOnHome" defaultChecked={ambassador?.showOnHome ?? false} label={fields.showOnHome} />
      <div className="md:col-span-2">
        <SeoFields
          title={ambassador?.seoTitle ?? ""}
          description={ambassador?.seoDescription ?? ""}
          image={ambassador?.seoImageId ? (images[ambassador.seoImageId] ?? null) : null}
          defaultTitle={`${ambassador?.name ?? ""} | LTDD`}
          defaultDescription={ambassador?.bio ?? ""}
        />
      </div>
    </>
  );
}

export default async function AmbassadorsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("ambassadors", "read");
  const canManage = can(actor.permissions, "ambassadors", "manage");
  const text = getMessages().contentPages.admin.ambassadors;
  const tools = getMessages().adminTools.ambassadors;
  const common = getMessages().admin.common;
  const raw = await searchParams;
  const search = first(raw.q).trim();
  const status = AMBASSADOR_STATUS_FILTERS.find((candidate) => candidate === single(raw.statut));
  const sort = parseSort<AmbassadorSortField>(raw, AMBASSADOR_SORT_FIELDS, DEFAULT_AMBASSADOR_SORT);
  const now = new Date();

  const [found, products, settingsPage] = await Promise.all([ambassadors.queries.list({ search: search || undefined }), ambassadors.products.listAll(), pages.queries.findBySlug("ambassadeurs")]);
  const list = filterAndSortAmbassadors(found, { status, sort, now });
  // The order of the page is changed in the list shown in that order, with no filter: any other view would reorder a part of it.
  const canReorder = canManage && sort.field === DEFAULT_AMBASSADOR_SORT.field && sort.direction === DEFAULT_AMBASSADOR_SORT.direction && !search && !status;
  const href = (changes: Record<string, string | undefined>) => listHref(PATH, raw, changes);
  const sortHref = (field: string) => {
    const next = nextSort(sort, field as AmbassadorSortField);
    return href({ tri: next.field, sens: next.direction });
  };
  const chips = [
    search ? filterChip("q", common.search, search, href({ q: undefined })) : null,
    status ? filterChip("statut", text.fields.status, text.status[status], href({ statut: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);
  const ids = list.flatMap((ambassador) => [ambassador.portraitId, ambassador.seoImageId, ...ambassador.galleryIds]).filter((id): id is string => Boolean(id));
  const summaries = await media.library.summaries([...new Set(ids)]);
  const images: Images = Object.fromEntries(summaries.map((summary) => [summary.id, summary]));
  // The agreements are private documents: described by name only, never as images.
  const documentIds = list.flatMap((ambassador) => (ambassador.consentDocumentId ? [ambassador.consentDocumentId] : []));
  const documents: Record<string, ConsentDocumentView> = Object.fromEntries(
    (await media.privateDocuments.describe([...new Set(documentIds)])).map((document) => [document.id, { id: document.id, name: document.name, inPrivateFolder: document.inPrivateFolder && document.isPdf }]),
  );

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

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {single(raw.tri) ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={common.search} placeholder={text.searchPlaceholder} />
        <SelectField label={text.fields.status} name="statut" defaultValue={status ?? ""} placeholder={common.all} options={AMBASSADOR_STATUS_FILTERS.map((value) => ({ value, label: text.status[value] }))} />
        <div className="flex gap-2 xl:justify-end">
          <button type="submit" className={buttonClasses("outline")}>
            {common.filter}
          </button>
        </div>
      </form>

      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
          <ActionForm action={saveAmbassadorAction} submitLabel={text.create} variant="primary">
            <AmbassadorFields images={images} documents={documents} products={products} />
          </ActionForm>
        </ItemPanel>
      ) : null}

      <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined })} />
      <SortBar columns={AMBASSADOR_SORT_FIELDS.map((field) => ({ field, label: tools.columns[field] }))} current={sort} hrefFor={sortHref} />
      <p className="text-small text-muted" aria-live="polite">
        {common.results.replace("{count}", String(list.length))}
      </p>
      {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
      <ManagedList
        label={text.title}
        canManage={canManage}
        reorder={canReorder ? reorderAmbassadorsAction : undefined}
        bulkBar={<PublicationBulkBar labels={tools.bulk} run={bulkAmbassadorsAction} />}
        rows={list.map((ambassador) => {
          const displayStatus = displayStatusOf(ambassador, now);
          return {
            id: ambassador.id,
            name: ambassador.name,
            content: (
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{ambassador.name}</span>
                    <StatusBadge tone={TONES[displayStatus] ?? "neutral"}>{text.status[displayStatus]}</StatusBadge>
                    {ambassador.showOnHome ? <StatusBadge tone="outline">{text.onHome}</StatusBadge> : null}
                    {ambassador.consentDocumentId && !documents[ambassador.consentDocumentId]?.inPrivateFolder ? <StatusBadge tone="danger">{getMessages().consentDocument.badge}</StatusBadge> : null}
                    {ambassador.consentEndDate ? <span className="text-caption text-muted">{text.expiresOn.replace("{date}", dateFormat.format(ambassador.consentEndDate))}</span> : null}
                  </>
                }
              >
                {canManage ? (
                  <>
                    <ActionForm action={saveAmbassadorAction} submitLabel={common.save}>
                      <AmbassadorFields ambassador={ambassador} images={images} documents={documents} products={products} />
                    </ActionForm>
                    <ActionButton
                      action={deleteAmbassadorAction}
                      label={text.delete}
                      fields={{ id: ambassador.id }}
                      variant="ghost"
                      confirm={{ title: text.deleteConfirm.title, message: text.deleteConfirm.message.replace("{name}", ambassador.name), confirmLabel: text.deleteConfirm.confirm }}
                    />
                  </>
                ) : (
                  <p className="text-small text-muted">{ambassador.bio}</p>
                )}
              </ItemPanel>
            ),
          };
        })}
      />
    </section>
  );
}
