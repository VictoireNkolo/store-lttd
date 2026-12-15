import type { Metadata } from "next";
import Link from "next/link";
import { media, pages, partners } from "@/composition-root";
import { deleteCategoryAction, deletePartnerAction, movePartnerAction, saveCategoryAction, savePartnerAction } from "@/modules/partners/adapters/in/next/partner-actions";
import type { PartnerListItem } from "@/modules/partners/ports/partner-repository";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import { LOGO_KINDS } from "@/modules/media/application/media";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { toDateInput } from "@/shared/http/form-schemas";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { Button, buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.partners.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TONES: Record<PartnerListItem["status"], StatusTone> = { draft: "neutral", published: "success", hidden: "outline" };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

type Categories = Awaited<ReturnType<typeof partners.queries.categories>>;

function PartnerFields({ partner, categories, logos }: { partner?: PartnerListItem; categories: Categories; logos: Record<string, MediaSummary> }) {
  const text = getMessages().contentPages.admin.partners;
  const fields = text.fields;
  const one = (id: string | null | undefined) => (id && logos[id] ? [logos[id] as MediaSummary] : []);
  return (
    <>
      {partner ? <input type="hidden" name="id" value={partner.id} /> : null}
      <TextField label={fields.name} name="name" defaultValue={partner?.name} required />
      <TextField label={fields.slug} name="slug" defaultValue={partner?.slug} required />
      <TextField label={fields.acronym} name="acronym" defaultValue={partner?.acronym} maxLength={12} />
      <SelectField label={fields.category} name="categoryId" defaultValue={partner?.categoryId} required options={categories.map((category) => ({ value: category.id, label: category.name }))} />
      <TextField label={fields.role} name="role" defaultValue={partner?.role} className="md:col-span-2" />
      <TextAreaField label={fields.description} name="description" defaultValue={partner?.description} className="md:col-span-2" />
      <MediaPicker name="logoDarkId" label={fields.logoDark} initial={one(partner?.logoDarkId)} multiple={false} kind={LOGO_KINDS} folder="partners" />
      <MediaPicker name="logoLightId" label={fields.logoLight} initial={one(partner?.logoLightId)} multiple={false} kind={LOGO_KINDS} folder="partners" />
      <TextField label={fields.link} name="link" type="url" defaultValue={partner?.link ?? ""} placeholder="https://" className="md:col-span-2" />
      <CheckboxField name="openInNewTab" defaultChecked={partner?.openInNewTab ?? true} label={fields.openInNewTab} />
      <CheckboxField name="showOnHome" defaultChecked={partner?.showOnHome ?? false} label={fields.showOnHome} />
      <CheckboxField name="showOnPage" defaultChecked={partner?.showOnPage ?? true} label={fields.showOnPage} />
      <TextField label={fields.startsAt} name="startsAt" type="date" defaultValue={toDateInput(partner?.startsAt ?? null)} />
      <TextField label={fields.endsAt} name="endsAt" type="date" defaultValue={toDateInput(partner?.endsAt ?? null)} />
      <SelectField label={fields.status} name="status" defaultValue={partner?.status ?? "draft"} options={(["draft", "published", "hidden"] as const).map((value) => ({ value, label: text.status[value] }))} />
    </>
  );
}

export default async function PartnersPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("partners", "read");
  const canManage = can(actor.permissions, "partners", "manage");
  const text = getMessages().contentPages.admin.partners;
  const common = getMessages().admin.common;
  const raw = await searchParams;
  const active = first(raw.onglet) === "types" ? "types" : "partners";
  const search = first(raw.q).trim();
  const categoryId = first(raw.type);

  const [categories, list, settingsPage] = await Promise.all([partners.queries.categories(), partners.queries.list({ search: search || undefined, categoryId: categoryId || undefined }), pages.queries.findBySlug("partenaires")]);
  const logoIds = list.flatMap((partner) => [partner.logoDarkId, partner.logoLightId]).filter((id): id is string => Boolean(id));
  const summaries = await media.library.summaries([...new Set(logoIds)]);
  const logos: Record<string, MediaSummary> = Object.fromEntries(summaries.map((summary) => [summary.id, summary]));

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
          { id: "partners", label: text.tabs.partners, href: "/admin/partenaires" },
          { id: "types", label: text.tabs.types, href: "/admin/partenaires?onglet=types" },
        ]}
      />

      {active === "partners" ? (
        <div className="flex flex-col gap-3">
          <form method="get" role="search" className="flex flex-wrap items-end gap-3">
            <TextField label={common.search} name="q" defaultValue={search} placeholder={text.searchPlaceholder} className="min-w-64" />
            <SelectField label={text.filterType} name="type" defaultValue={categoryId} placeholder={text.allTypes} options={categories.map((category) => ({ value: category.id, label: category.name }))} />
            <Button type="submit" variant="outline">
              {common.filter}
            </Button>
          </form>
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
              <ActionForm action={savePartnerAction} submitLabel={text.create} variant="primary" resetOnSuccess>
                <PartnerFields categories={categories} logos={logos} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
          {list.map((partner) => (
            <div key={partner.id} className="flex items-start gap-2">
              {canManage ? (
                <div className="flex flex-col">
                  <ActionButton action={movePartnerAction} label="↑" ariaLabel={text.moveUp.replace("{name}", partner.name)} fields={{ id: partner.id, direction: "up" }} variant="ghost" />
                  <ActionButton action={movePartnerAction} label="↓" ariaLabel={text.moveDown.replace("{name}", partner.name)} fields={{ id: partner.id, direction: "down" }} variant="ghost" />
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <ItemPanel
                  summary={
                    <>
                      <span className="font-semibold">{partner.name}</span>
                      <StatusBadge tone={TONES[partner.status]}>{text.status[partner.status]}</StatusBadge>
                      <span className="text-caption text-muted">
                        {partner.categoryName} · {partner.role}
                      </span>
                      {partner.showOnHome ? <StatusBadge tone="outline">{text.onHome}</StatusBadge> : null}
                      {partner.showOnPage ? <StatusBadge tone="outline">{text.onPage}</StatusBadge> : null}
                      <span className="text-caption text-muted">{partner.link ? text.hasLink : text.noLink}</span>
                    </>
                  }
                >
                  {canManage ? (
                    <>
                      <ActionForm action={savePartnerAction} submitLabel={common.save}>
                        <PartnerFields partner={partner} categories={categories} logos={logos} />
                      </ActionForm>
                      <ActionButton
                        action={deletePartnerAction}
                        label={text.delete}
                        fields={{ id: partner.id }}
                        variant="ghost"
                        confirm={{ title: text.deleteConfirm.title, message: text.deleteConfirm.message.replace("{name}", partner.name), confirmLabel: text.deleteConfirm.confirm }}
                      />
                    </>
                  ) : (
                    <p className="text-small text-muted">{partner.description}</p>
                  )}
                </ItemPanel>
              </div>
            </div>
          ))}
          <Link href="/partenaires" target="_blank" className={buttonClasses("ghost", "md", "self-start")}>
            /partenaires
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.types.add}</span>}>
              <ActionForm action={saveCategoryAction} submitLabel={text.create} variant="primary" resetOnSuccess>
                <TextField label={text.types.name} name="name" required />
                <TextField label={text.types.slug} name="slug" required />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {categories.map((category) => (
            <ItemPanel
              key={category.id}
              summary={
                <>
                  <span className="font-semibold">{category.name}</span>
                  <span className="text-caption text-muted">{text.types.count.replace("{count}", String(category.partnerCount))}</span>
                </>
              }
            >
              {canManage ? (
                <>
                  <ActionForm action={saveCategoryAction} submitLabel={common.save}>
                    <input type="hidden" name="id" value={category.id} />
                    <TextField label={text.types.name} name="name" defaultValue={category.name} required />
                    <TextField label={text.types.slug} name="slug" defaultValue={category.slug} required />
                  </ActionForm>
                  <ActionButton
                    action={deleteCategoryAction}
                    label={text.delete}
                    fields={{ id: category.id }}
                    variant="ghost"
                    confirm={{ title: text.types.deleteConfirm.title, message: text.types.deleteConfirm.message.replace("{name}", category.name), confirmLabel: text.types.deleteConfirm.confirm }}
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
