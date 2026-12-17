import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { media, pages } from "@/composition-root";
import {
  publishPageAction,
  restoreVersionAction,
  saveContactSettingsAction,
  saveModuleOptionsAction,
  savePageAction,
  unpublishPageAction,
} from "@/modules/content/adapters/in/next/page-actions";
import { BlockEditor } from "@/modules/content/adapters/ui/block-editor";
import { hasBlocks, hasUnpublishedChanges, isLocked, isProtected, parseContactSettings, parseModuleOptions } from "@/modules/content/application/page";
import { mediaIdsOfBlocks } from "@/modules/content/application/page-blocks";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { PublishOnSocialLink } from "@/modules/social/adapters/ui/publish-on-social-link";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { generatedShareCardPath } from "@/modules/seo/adapters/in/next/share-card-response";
import { SeoFields } from "@/shared/ui/seo-fields";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.pages.title };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

export default async function PageEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdminPermission("pages", "read");
  const canManage = can(actor.permissions, "pages", "manage");
  const { id } = await params;
  const page = await pages.queries.findById(id);
  if (!page) notFound();

  const text = getMessages().contentPages.admin.pages;
  const common = getMessages().admin.common;
  const ids = [...mediaIdsOfBlocks(page.draft.blocks), page.draft.bannerId, page.draft.seoImageId].filter((value): value is string => Boolean(value));
  const [summaries, versions, authors] = await Promise.all([media.library.summaries(ids), pages.queries.listVersions(id), pages.authors.list()]);
  const images: Record<string, MediaSummary> = Object.fromEntries(summaries.map((summary) => [summary.id, summary]));
  const authorName = (authorId: string | null) => authors.find((author) => author.id === authorId)?.name ?? text.unknownAuthor;
  const pending = hasUnpublishedChanges(page);
  const protectedPage = isProtected(page.kind);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <Link href="/admin/pages" className="text-small text-muted underline underline-offset-2">
          {text.back}
        </Link>
        <h1 className="font-display text-h1 uppercase leading-tight">{page.draft.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge tone="outline">{text.kinds[page.kind]}</StatusBadge>
          <StatusBadge tone={PUBLICATION_TONES[page.status]}>{getMessages().admin.status[page.status]}</StatusBadge>
          {pending && page.status === "published" ? <StatusBadge tone="primary">{text.unpublishedChanges}</StatusBadge> : null}
          <Link href={`/admin/pages/${id}/apercu`} target="_blank" className={buttonClasses("outline")}>
            {text.preview}
          </Link>
          {can(actor.permissions, "socialPosts", "manage") && page.status === "published" ? <PublishOnSocialLink type="page" id={id} /> : null}
        </div>
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}

      <ActionForm action={savePageAction} submitLabel={protectedPage ? common.save : text.saveDraft} variant="outline" fieldsClassName="flex flex-col gap-5">
        <input type="hidden" name="id" value={id} />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label={text.fields.title} name="title" defaultValue={page.draft.title} required readOnly={!canManage} />
          <TextField label={text.fields.slug} name="slug" defaultValue={page.slug} readOnly={!canManage || isLocked(page)} hint={isLocked(page) ? text.slugLocked : text.slugHint} />
        </div>
        <TextAreaField label={text.fields.lead} name="lead" defaultValue={page.draft.lead} readOnly={!canManage} />
        <MediaPicker name="bannerId" label={text.fields.banner} initial={page.draft.bannerId && images[page.draft.bannerId] ? [images[page.draft.bannerId] as MediaSummary] : []} multiple={false} kind="image" folder="pages" readOnly={!canManage} />
        {hasBlocks(page.kind) ? <BlockEditor initial={page.draft.blocks} images={images} readOnly={!canManage} /> : null}
        <SeoFields
          title={page.draft.seoTitle}
          description={page.draft.seoDescription}
          image={page.draft.seoImageId ? (images[page.draft.seoImageId] ?? null) : null}
          defaultTitle={`${page.draft.title} | LTDD`}
          defaultDescription={page.draft.lead}
          readOnly={!canManage}
          generatedCardUrl={await generatedShareCardPath("page", page.slug)}
          generatedFrom="content"
        />
      </ActionForm>

      {canManage ? (
        <div className="flex flex-wrap gap-3">
          <ActionButton action={publishPageAction} label={protectedPage ? text.republish : text.publish} fields={{ id }} variant="primary" />
          {!protectedPage && page.status === "published" ? <ActionButton action={unpublishPageAction} label={text.unpublish} fields={{ id }} /> : null}
        </div>
      ) : null}

      {page.slug === "contact" ? <ContactSettingsForm settings={parseContactSettings(page.settings)} canManage={canManage} /> : null}
      {page.slug === "partenaires" || page.slug === "rewards" ? <ModuleOptionsForm slug={page.slug} options={parseModuleOptions(page.settings)} canManage={canManage} /> : null}

      <section aria-labelledby="versions-title" className="flex flex-col gap-3">
        <h2 id="versions-title" className="font-heading text-h4 font-extrabold">
          {text.versions.title}
        </h2>
        {versions.length === 0 ? <p className="text-small text-muted">{text.versions.empty}</p> : null}
        <ul className="flex flex-col gap-2">
          {versions.map((version) => (
            <li key={version.id} className="flex flex-wrap items-center gap-3 rounded-m border border-border bg-surface p-3">
              <time dateTime={version.createdAt.toISOString()} className="font-semibold">
                {dateFormat.format(version.createdAt)}
              </time>
              <span className="flex-1 text-small text-muted">{authorName(version.authorId)}</span>
              <Link href={`/admin/pages/${id}/apercu?version=${version.id}`} target="_blank" className={buttonClasses("ghost")}>
                {text.versions.view}
              </Link>
              {canManage ? <ActionButton action={restoreVersionAction} label={text.versions.restore} fields={{ id, versionId: version.id }} /> : null}
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

function ContactSettingsForm({ settings, canManage }: { settings: ReturnType<typeof parseContactSettings>; canManage: boolean }) {
  const text = getMessages().contentPages.admin.pages.contact;
  return (
    <ItemPanel summary={<span className="font-semibold">{text.title}</span>} open>
      <p className="text-small text-muted">
        {text.reminder} <Link href="/admin/parametres" className="underline underline-offset-2">{text.reminderLink}</Link>
      </p>
      {canManage ? (
        <ActionForm action={saveContactSettingsAction} submitLabel={getMessages().admin.common.save} fieldsClassName="flex flex-col gap-4">
          <TextField label={text.boxTitle} name="boxTitle" defaultValue={settings.boxTitle} />
          <TextAreaField label={text.boxText} name="boxText" defaultValue={settings.boxText} />
          <TextAreaField label={text.subjects} name="subjects" defaultValue={settings.subjects.join("\n")} rows={7} hint={text.subjectsHint} />
          <TextField label={text.buttonLabel} name="buttonLabel" defaultValue={settings.buttonLabel} required />
          <TextField label={text.delay} name="redirectDelaySeconds" type="number" min={0} max={10} defaultValue={settings.redirectDelaySeconds} required />
          <TextAreaField label={text.notice} name="notice" defaultValue={settings.notice} />
          <CheckboxField name="showMap" defaultChecked={settings.showMap} label={text.showMap} />
        </ActionForm>
      ) : null}
    </ItemPanel>
  );
}

function ModuleOptionsForm({ slug, options, canManage }: { slug: string; options: ReturnType<typeof parseModuleOptions>; canManage: boolean }) {
  const text = getMessages().contentPages.admin.pages.moduleOptions;
  if (!canManage) return null;
  return (
    <ItemPanel summary={<span className="font-semibold">{text.title}</span>} open>
      <ActionForm action={saveModuleOptionsAction} submitLabel={getMessages().admin.common.save} fieldsClassName="flex flex-col gap-4">
        <input type="hidden" name="slug" value={slug} />
        {slug === "partenaires" ? <CheckboxField name="groupByType" defaultChecked={options.groupByType} label={text.groupByType} /> : null}
        {slug === "rewards" ? (
          <>
            <SelectField label={text.order} name="order" defaultValue={options.order} options={(["chronological", "manual"] as const).map((value) => ({ value, label: text.orders[value] }))} />
            <SelectField label={text.grouping} name="grouping" defaultValue={options.grouping} options={(["none", "year", "category"] as const).map((value) => ({ value, label: text.groupings[value] }))} />
            <CheckboxField name="keyFigures" defaultChecked={options.keyFigures} label={text.keyFigures} />
          </>
        ) : null}
      </ActionForm>
    </ItemPanel>
  );
}
