import type { Metadata } from "next";
import Link from "next/link";
import { ambassadors, media, pages } from "@/composition-root";
import { deleteAmbassadorAction, moveAmbassadorAction, saveAmbassadorAction } from "@/modules/ambassadors/adapters/in/next/ambassador-actions";
import { displayStatusOf, type Ambassador } from "@/modules/ambassadors/application/ambassador";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { ConsentDocumentField, type ConsentDocumentView } from "@/modules/ambassadors/adapters/ui/consent-document-field";
import { MAX_UPLOAD_BYTES } from "@/modules/media/application/upload-policy";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { toDateInput } from "@/shared/http/form-schemas";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { CheckboxList } from "@/shared/ui/checkbox-list";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { RepeatableRows } from "@/shared/ui/repeatable-rows";
import { SelectField } from "@/shared/ui/select-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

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
  const common = getMessages().admin.common;
  const search = first((await searchParams).q).trim();
  const now = new Date();

  const [list, products, settingsPage] = await Promise.all([ambassadors.queries.list({ search: search || undefined }), ambassadors.products.listAll(), pages.queries.findBySlug("ambassadeurs")]);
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

      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <TextField label={common.search} name="q" defaultValue={search} placeholder={text.searchPlaceholder} className="min-w-64" />
        <Button type="submit" variant="outline">
          {common.search}
        </Button>
      </form>

      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
          <ActionForm action={saveAmbassadorAction} submitLabel={text.create} variant="primary">
            <AmbassadorFields images={images} documents={documents} products={products} />
          </ActionForm>
        </ItemPanel>
      ) : null}

      {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
      {list.map((ambassador) => {
        const status = displayStatusOf(ambassador, now);
        return (
          <div key={ambassador.id} className="flex items-start gap-2">
            {canManage ? (
              <div className="flex flex-col">
                <ActionButton action={moveAmbassadorAction} label="↑" ariaLabel={text.moveUp.replace("{name}", ambassador.name)} fields={{ id: ambassador.id, direction: "up" }} variant="ghost" />
                <ActionButton action={moveAmbassadorAction} label="↓" ariaLabel={text.moveDown.replace("{name}", ambassador.name)} fields={{ id: ambassador.id, direction: "down" }} variant="ghost" />
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{ambassador.name}</span>
                    <StatusBadge tone={TONES[status] ?? "neutral"}>{text.status[status]}</StatusBadge>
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
            </div>
          </div>
        );
      })}
    </section>
  );
}
