import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { contentAdmin, media } from "@/composition-root";
import { deleteItemAction, duplicateItemAction, moveSectionAction, reorderItemsAction, saveHomeSettingsAction, saveItemAction, saveSectionAction } from "@/modules/content/adapters/in/next/home-actions";
import { MoveButtons } from "@/modules/content/adapters/ui/admin/move-buttons";
import {
  ANNOUNCEMENT_COLORS,
  ANNOUNCEMENT_MAX_LENGTH,
  BANNER_PLACEMENTS,
  DIRECTIONS,
  INTRO_FREQUENCIES,
  SLIDER_TYPES,
  TRUST_ICONS,
  type AnnouncementRecord,
  type BannerRecord,
  type HeroSlideRecord,
  type HomeSettings,
  type TrustItemRecord,
} from "@/modules/content/application/home-content";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { LOGO_KINDS } from "@/modules/media/application/media";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { PreviewLink } from "@/shared/ui/preview-link";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { SortableList } from "@/shared/ui/sortable-list";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().adminHome.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TAB_OF: Record<string, "slides" | "bandeau" | "bannieres" | "reassurance"> = { slide: "slides", announcement: "bandeau", banner: "bannieres", trust: "reassurance" };
const TAB_IDS = ["sections", "slides", "bandeau", "bannieres", "reassurance", "mises-en-avant", "animations"] as const;
type TabId = (typeof TAB_IDS)[number];
const text = () => getMessages().adminHome;

// Business time zone (UTC+1): the value of a `datetime-local` field.
const toInput = (date: Date | null) => (date ? new Date(date.getTime() + 3_600_000).toISOString().slice(0, 16) : "");
const statusLabels = () => ({ ...text().statuses, draft: getMessages().admin.status.draft });
const statusOptions = () => (["draft", "published", "hidden"] as const).map((value) => ({ value, label: statusLabels()[value] }));
// A copy is a draft: it is shown as one, never as published.
const statusOf = (status: string) => (status === "hidden" ? "hidden" : status === "draft" ? "draft" : "published");
const dateLabel = (date: Date | null) => (date ? toInput(date).replace("T", " ") : "…");

function Period({ item }: { item: { startsAt: Date | null; endsAt: Date | null } }) {
  const t = text();
  return item.startsAt || item.endsAt ? <>{t.period.replace("{from}", dateLabel(item.startsAt)).replace("{to}", dateLabel(item.endsAt))}</> : <>{t.noPeriod}</>;
}

function PeriodFields({ item }: { item?: { startsAt: Date | null; endsAt: Date | null } }) {
  const t = text().fields;
  return (
    <>
      <TextField type="datetime-local" label={t.startsAt} name="startsAt" defaultValue={toInput(item?.startsAt ?? null)} />
      <TextField type="datetime-local" label={t.endsAt} name="endsAt" defaultValue={toInput(item?.endsAt ?? null)} />
    </>
  );
}

// Slides and banners can be copied (BO-03.6).
const DUPLICABLE = ["slide", "banner"];

function ItemFooter({ entity, id, name, canManage }: { entity: string; id: string; name: string; canManage: boolean }) {
  const t = text();
  if (!canManage) return null;
  return (
    <>
      {DUPLICABLE.includes(entity) ? <ActionButton action={duplicateItemAction} label={getMessages().adminTools.home.duplicate} ariaLabel={`${getMessages().adminTools.home.duplicate} : ${name}`} fields={{ entity, id }} /> : null}
      <ActionForm action={deleteItemAction} submitLabel={t.delete} variant="danger" confirm={{ title: t.deleteTitle.replace("{name}", name), message: t.deleteMessage, confirmLabel: t.delete }}>
        <input type="hidden" name="entity" value={entity} />
        <input type="hidden" name="id" value={id} />
      </ActionForm>
    </>
  );
}

function SettingsForm({ group, children, canManage, label }: { group: string; children: ReactNode; canManage: boolean; label?: string }) {
  return (
    <ActionForm action={saveHomeSettingsAction} submitLabel={label ?? getMessages().adminHome.save} variant="primary">
      <input type="hidden" name="group" value={group} />
      <fieldset disabled={!canManage} className="contents">
        {children}
      </fieldset>
    </ActionForm>
  );
}

export default async function HomeAdminPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("home", "read");
  const { onglet } = await searchParams;
  const active: TabId = TAB_IDS.find((id) => id === onglet) ?? "sections";
  const t = text();
  const canManage = can(actor.permissions, "home", "manage");
  const canManageFeatured = can(actor.permissions, "featured", "manage");
  const repository = contentAdmin.home;
  const [sections, slides, announcements, banners, trust, slider, animations, partnersBlock, featured] = await Promise.all([
    repository.sections.list(),
    repository.slides.list(),
    repository.announcements.list(),
    repository.banners.list(),
    repository.trust.list(),
    repository.settings("slider"),
    repository.settings("animations"),
    repository.settings("partnersBlock"),
    repository.settings("featured"),
  ]);
  const mediaIds = [...slides.flatMap((slide) => [slide.imageId, slide.mobileImageId]), ...banners.flatMap((banner) => [banner.imageId, banner.mobileImageId]), animations.introLogoMediaId].filter((id): id is string => id !== null);
  const summaries = new Map((await media.library.summaries([...new Set(mediaIds)])).map((summary) => [summary.id, summary]));
  const picked = (id: string | null) => (id && summaries.get(id) ? [summaries.get(id)!] : []);

  const slideFields = (slide?: HeroSlideRecord) => (
    <>
      <MediaPicker name="imageId" label={t.fields.image} initial={picked(slide?.imageId ?? null)} folder="pages" kind="image" readOnly={!canManage} />
      <MediaPicker name="mobileImageId" label={t.fields.mobileImage} initial={picked(slide?.mobileImageId ?? null)} folder="pages" kind="image" readOnly={!canManage} />
      <TextField label={t.fields.title} name="title" defaultValue={slide?.title} />
      <TextField label={t.fields.text} name="text" defaultValue={slide?.text} />
      <TextField label={t.fields.buttonLabel} name="buttonLabel" defaultValue={slide?.buttonLabel} />
      <TextField label={t.fields.link} name="link" defaultValue={slide?.link} hint={t.fields.linkHint} />
      <PeriodFields item={slide} />
      <SelectField label={t.fields.status} name="status" defaultValue={statusOf(slide?.status ?? "published")} options={statusOptions()} />
    </>
  );
  const bannerFields = (banner?: BannerRecord) => (
    <>
      <TextField label={t.fields.name} name="name" defaultValue={banner?.name} required />
      <SelectField label={t.fields.placement} name="placement" defaultValue={banner?.placement ?? "home"} options={BANNER_PLACEMENTS.map((value) => ({ value, label: t.bannerPlacements[value] }))} />
      <MediaPicker name="imageId" label={t.fields.image} initial={picked(banner?.imageId ?? null)} folder="pages" kind="image" readOnly={!canManage} />
      <MediaPicker name="mobileImageId" label={t.fields.mobileImage} initial={picked(banner?.mobileImageId ?? null)} folder="pages" kind="image" readOnly={!canManage} />
      <TextField label={t.fields.title} name="title" defaultValue={banner?.title} />
      <TextField label={t.fields.text} name="text" defaultValue={banner?.text} />
      <TextField label={t.fields.buttonLabel} name="buttonLabel" defaultValue={banner?.buttonLabel} />
      <TextField label={t.fields.link} name="link" defaultValue={banner?.link} hint={t.fields.linkHint} />
      <PeriodFields item={banner} />
      <SelectField label={t.fields.status} name="status" defaultValue={statusOf(banner?.status ?? "published")} options={statusOptions()} />
    </>
  );
  const announcementFields = (message?: AnnouncementRecord) => (
    <>
      <TextField label={t.fields.messageText} name="text" defaultValue={message?.text} maxLength={ANNOUNCEMENT_MAX_LENGTH} hint={t.counter.replace("{count}", String(message?.text.length ?? 0))} required className="md:col-span-2" />
      <TextField label={t.fields.link} name="link" defaultValue={message?.link} hint={t.fields.linkHint} />
      <SelectField label={t.fields.color} name="color" defaultValue={message?.color ?? "standard"} options={ANNOUNCEMENT_COLORS.map((value) => ({ value, label: t.colors[value] }))} />
      <PeriodFields item={message} />
      <SelectField label={t.fields.status} name="status" defaultValue={statusOf(message?.status ?? "published")} options={statusOptions()} />
    </>
  );
  const trustFields = (item?: TrustItemRecord) => (
    <>
      <SelectField label={t.fields.icon} name="icon" defaultValue={item?.icon ?? "star"} options={TRUST_ICONS.map((value) => ({ value, label: value }))} />
      <TextField label={t.fields.iconTitle} name="title" defaultValue={item?.title} required />
      <TextField label={t.fields.text} name="text" defaultValue={item?.text} />
      <SelectField label={t.fields.status} name="status" defaultValue={statusOf(item?.status ?? "published")} options={statusOptions()} />
    </>
  );

  type Group<R> = { key: string; title: string | null; items: R[] };

  // Every list is ordered by drag and drop, with its keyboard alternative (BO-03.2): the banners are ordered inside their placement.
  function list<R extends { id: string; status: string }>(entity: string, items: R[], label: (item: R) => string, summaryExtra: (item: R) => ReactNode, fields: (item?: R) => ReactNode, groups?: Group<R>[]) {
    const shown: Group<R>[] = groups ?? [{ key: entity, title: null, items }];
    const card = (item: R) => (
      <ItemPanel
        summary={
          <>
            <span className="font-semibold">{label(item)}</span>
            <StatusBadge tone={PUBLICATION_TONES[statusOf(item.status)]}>{statusLabels()[statusOf(item.status)]}</StatusBadge>
            <span className="text-caption text-muted">{summaryExtra(item)}</span>
          </>
        }
      >
        {canManage ? (
          <ActionForm action={saveItemAction} submitLabel={t.save}>
            <input type="hidden" name="entity" value={entity} />
            <input type="hidden" name="id" value={item.id} />
            {fields(item)}
          </ActionForm>
        ) : null}
        {entity === "slide" || entity === "banner" ? <PreviewLink href={`/admin/accueil/apercu/${entity}/${item.id}`} name={label(item)} /> : null}
        <ItemFooter entity={entity} id={item.id} name={label(item)} canManage={canManage} />
      </ItemPanel>
    );
    return (
      <div className="flex flex-col gap-3">
        {canManage ? (
          <ItemPanel summary={<span className="font-semibold">{t.add}</span>}>
            <ActionForm action={saveItemAction} submitLabel={t.create} resetOnSuccess>
              <input type="hidden" name="entity" value={entity} />
              {fields()}
            </ActionForm>
          </ItemPanel>
        ) : null}
        {items.length === 0 ? <p className="text-small text-muted">{t.empty}</p> : null}
        {shown
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <section key={group.key} className="flex flex-col gap-3">
              {group.title ? <h2 className="font-heading text-h4 font-extrabold uppercase">{group.title}</h2> : null}
              <SortableList
                label={group.title ?? t.tabs[TAB_OF[entity] ?? "slides"]}
                disabled={!canManage}
                reorder={reorderItemsAction.bind(null, entity)}
                items={group.items.map((item) => ({ id: item.id, name: label(item), content: card(item) }))}
              />
            </section>
          ))}
      </div>
    );
  }

  const checks = (group: keyof HomeSettings, flags: Record<string, boolean>, labels: Record<string, unknown>) =>
    Object.entries(flags).map(([name, checked]) => <CheckboxField key={`${group}-${name}`} name={name} defaultChecked={checked} label={String(labels[name] ?? name)} />);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-prose">
          <h1 className="font-display text-h1 uppercase leading-tight">{t.title}</h1>
          <p className="mt-2 text-small text-muted">{t.intro}</p>
        </div>
        <Link href="/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-m border border-border px-4 font-heading text-small font-bold uppercase">
          {t.preview}
        </Link>
      </header>
      {!canManage ? <ReadOnlyBanner>{getMessages().admin.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs label={t.title} active={active} tabs={TAB_IDS.map((id) => ({ id, label: t.tabs[id], href: id === "sections" ? "/admin/accueil" : `/admin/accueil?onglet=${id}` }))} />

      {active === "sections" ? (
        <div className="flex flex-col gap-3">
          <p className="text-small text-muted">{t.sectionsHint}</p>
          {sections.map((section, index) => (
            <ItemPanel
              key={section.key}
              summary={
                <>
                  <span className="font-semibold">{t.sectionNames[section.key]}</span>
                  <StatusBadge tone={section.enabled ? "success" : "neutral"}>{section.enabled ? getMessages().admin.common.yes : getMessages().admin.common.no}</StatusBadge>
                </>
              }
            >
              {canManage ? (
                <>
                  <MoveButtons action={moveSectionAction} fields={{ key: section.key }} upLabel={`${t.moveUp} ${t.sectionNames[section.key]}`} downLabel={`${t.moveDown} ${t.sectionNames[section.key]}`} disableUp={index === 0} disableDown={index === sections.length - 1} />
                  <ActionForm action={saveSectionAction} submitLabel={t.save}>
                    <input type="hidden" name="key" value={section.key} />
                    <TextField label={t.fields.title} name="title" defaultValue={section.title} />
                    <TextField label={t.fields.subtitle} name="subtitle" defaultValue={section.subtitle} />
                    <CheckboxField name="enabled" defaultChecked={section.enabled} label={t.fields.enabled} />
                  </ActionForm>
                </>
              ) : null}
            </ItemPanel>
          ))}
        </div>
      ) : null}

      {active === "slides" ? (
        <div className="flex flex-col gap-5">
          <p className="text-small text-muted">{t.slidesNote}</p>
          <SettingsForm group="slider" canManage={canManage}>
            <h2 className="font-heading text-h4 font-extrabold uppercase md:col-span-2">{t.slider.title}</h2>
            <TextField type="number" step="0.1" min="1" label={t.slider.durationSeconds} name="durationSeconds" defaultValue={slider.durationSeconds} />
            <TextField type="number" step="0.1" min="0.1" label={t.slider.transitionSeconds} name="transitionSeconds" defaultValue={slider.transitionSeconds} />
            <SelectField label={t.slider.type} name="type" defaultValue={slider.type} options={SLIDER_TYPES.map((value) => ({ value, label: t.slider.types[value] }))} />
            <SelectField label={t.slider.direction} name="direction" defaultValue={slider.direction} options={DIRECTIONS.map((value) => ({ value, label: t.slider.directions[value] }))} />
            <CheckboxField name="autoplay" defaultChecked={slider.autoplay} label={t.slider.autoplay} />
            <CheckboxField name="pauseOnHover" defaultChecked={slider.pauseOnHover} label={t.slider.pauseOnHover} />
          </SettingsForm>
          {list("slide", slides, (slide) => slide.title || t.noImage, (slide) => <Period item={slide} />, slideFields)}
        </div>
      ) : null}

      {active === "bandeau" ? list("announcement", announcements, (message) => message.text, (message) => <Period item={message} />, announcementFields) : null}
      {active === "bannieres" ? list("banner", banners, (banner) => banner.name, (banner) => t.bannerPlacements[banner.placement], bannerFields, BANNER_PLACEMENTS.map((placement) => ({ key: placement, title: t.bannerPlacements[placement], items: banners.filter((banner) => banner.placement === placement) }))) : null}
      {active === "reassurance" ? list("trust", trust, (item) => item.title, (item) => item.icon, trustFields) : null}

      {active === "mises-en-avant" ? (
        <div className="flex flex-col gap-3">
          {!canManageFeatured ? <ReadOnlyBanner>{getMessages().admin.common.readOnly}</ReadOnlyBanner> : null}
          <SettingsForm group="featured" canManage={canManageFeatured}>
            <TextField type="number" min="1" label={t.featured.newDays} name="newDays" defaultValue={featured.newDays} />
            <TextField type="number" min="2" label={t.featured.itemCount} name="itemCount" defaultValue={featured.itemCount} />
          </SettingsForm>
          <p className="text-small text-muted">{t.featured.bestSellers}</p>
          <p className="text-small text-muted">{t.featured.staffPicks}</p>
        </div>
      ) : null}

      {active === "animations" ? (
        <div className="flex flex-col gap-6">
          <p className="text-small text-muted">{t.animations.note}</p>
          <SettingsForm group="animations" canManage={canManage}>
            {checks("animations", { introLogo: animations.introLogo, wave: animations.wave, titleZoom: animations.titleZoom, photoHover: animations.photoHover, coinDrop: animations.coinDrop, goldPrize: animations.goldPrize, storeArrow: animations.storeArrow }, t.animations)}
            <MediaPicker name="introLogoMediaId" label={t.animations.introLogoMediaId} initial={picked(animations.introLogoMediaId)} folder="brand" kind={LOGO_KINDS} readOnly={!canManage} />
            <SelectField label={t.animations.introFrequency} name="introFrequency" defaultValue={animations.introFrequency} options={INTRO_FREQUENCIES.map((value) => ({ value, label: t.animations.frequencies[value] }))} />
            <SelectField label={t.animations.direction} name="direction" defaultValue={animations.direction} options={DIRECTIONS.map((value) => ({ value, label: t.slider.directions[value] }))} />
          </SettingsForm>
          <h2 className="font-heading text-h4 font-extrabold uppercase">{t.partners.title}</h2>
          <SettingsForm group="partnersBlock" canManage={canManage}>
            <CheckboxField name="enabled" defaultChecked={partnersBlock.enabled} label={t.partners.enabled} />
            <TextField label={t.partners.blockTitle} name="title" defaultValue={partnersBlock.title} />
            <TextField type="number" step="1" min="1" label={t.partners.speedSeconds} name="speedSeconds" defaultValue={partnersBlock.speedSeconds} />
            <SelectField label={t.partners.direction} name="direction" defaultValue={partnersBlock.direction} options={DIRECTIONS.map((value) => ({ value, label: t.slider.directions[value] }))} />
          </SettingsForm>
        </div>
      ) : null}
    </section>
  );
}
