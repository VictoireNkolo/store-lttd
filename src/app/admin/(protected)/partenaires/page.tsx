import type { Metadata } from "next";
import Link from "next/link";
import { media, pages, partners } from "@/composition-root";
import { bulkPartnersAction, deleteCategoryAction, deletePartnerAction, reorderPartnersAction, saveCategoryAction, savePartnerAction } from "@/modules/partners/adapters/in/next/partner-actions";
import { DEFAULT_PARTNER_SORT, PARTNER_SORT_FIELDS, PARTNER_STATUSES, filterAndSortPartners, type PartnerSortField } from "@/modules/partners/application/partner-list";
import type { PartnerListItem } from "@/modules/partners/ports/partner-repository";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import { LOGO_KINDS } from "@/modules/media/application/media";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { toDateInput } from "@/shared/http/form-schemas";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { ManagedList } from "@/shared/ui/managed-list";
import { PublicationBulkBar } from "@/shared/ui/publication-bulk-bar";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { SortBar } from "@/shared/ui/sort-header";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.partners.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TONES: Record<PartnerListItem["status"], StatusTone> = { draft: "neutral", published: "success", hidden: "outline" };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const PATH = "/admin/partenaires";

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
  const tools = getMessages().adminTools.partners;
  const common = getMessages().admin.common;
  const raw = await searchParams;
  const active = first(raw.onglet) === "types" ? "types" : "partners";
  const search = first(raw.q).trim();
  const categoryId = first(raw.type);
  const status = PARTNER_STATUSES.find((candidate) => candidate === single(raw.statut));
  const sort = parseSort<PartnerSortField>(raw, PARTNER_SORT_FIELDS, DEFAULT_PARTNER_SORT);

  const [categories, found, settingsPage] = await Promise.all([partners.queries.categories(), partners.queries.list({ search: search || undefined, categoryId: categoryId || undefined }), pages.queries.findBySlug("partenaires")]);
  const list = filterAndSortPartners(found, { status, sort });
  // The order of the storefront is changed in the list shown in that order, with no filter: any other view would reorder a part of it.
  const canReorder = canManage && sort.field === DEFAULT_PARTNER_SORT.field && sort.direction === DEFAULT_PARTNER_SORT.direction && !search && !categoryId && !status;
  const href = (changes: Record<string, string | undefined>) => listHref(PATH, raw, changes);
  const sortHref = (field: string) => {
    const next = nextSort(sort, field as PartnerSortField);
    return href({ tri: next.field, sens: next.direction });
  };
  const chips = [
    search ? filterChip("q", common.search, search, href({ q: undefined })) : null,
    categoryId ? filterChip("type", text.filterType, categories.find((category) => category.id === categoryId)?.name ?? "", href({ type: undefined })) : null,
    status ? filterChip("statut", text.fields.status, text.status[status], href({ statut: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);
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
          <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
            {single(raw.tri) ? (
              <>
                <input type="hidden" name="tri" value={sort.field} />
                <input type="hidden" name="sens" value={sort.direction} />
              </>
            ) : null}
            <ListSearch label={common.search} placeholder={text.searchPlaceholder} />
            <SelectField label={text.filterType} name="type" defaultValue={categoryId} placeholder={text.allTypes} options={categories.map((category) => ({ value: category.id, label: category.name }))} />
            <SelectField label={text.fields.status} name="statut" defaultValue={status ?? ""} placeholder={common.all} options={PARTNER_STATUSES.map((value) => ({ value, label: text.status[value] }))} />
            <div className="flex gap-2 xl:justify-end">
              <button type="submit" className={buttonClasses("outline")}>
                {common.filter}
              </button>
            </div>
          </form>
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
              <ActionForm action={savePartnerAction} submitLabel={text.create} variant="primary" resetOnSuccess>
                <PartnerFields categories={categories} logos={logos} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          <FilterChips chips={chips} clearHref={href({ q: undefined, type: undefined, statut: undefined })} />
          <SortBar columns={PARTNER_SORT_FIELDS.map((field) => ({ field, label: tools.columns[field] }))} current={sort} hrefFor={sortHref} />
          {canReorder ? <p className="text-small text-muted">{tools.dragHint}</p> : null}
          <p className="text-small text-muted" aria-live="polite">
            {common.results.replace("{count}", String(list.length))}
          </p>
          {list.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
          <ManagedList
            label={text.title}
            canManage={canManage}
            reorder={canReorder ? reorderPartnersAction : undefined}
            bulkBar={<PublicationBulkBar labels={tools.bulk} run={bulkPartnersAction} />}
            rows={list.map((partner) => ({
              id: partner.id,
              name: partner.name,
              content: (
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
              ),
            }))}
          />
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
