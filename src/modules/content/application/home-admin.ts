import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { assertUsableMedia, type MediaUsability, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import type { HomeRepository } from "../ports/home-repository";
import { ContentItemNotFound, InvalidHomeContent } from "./content-errors";
import {
  MIN_FEATURED_ITEMS,
  type AnnouncementInput,
  type AnnouncementRecord,
  type BannerInput,
  type BannerRecord,
  type HeroSlideInput,
  type HeroSlideRecord,
  type HomeSectionInput,
  type HomeSectionKey,
  type HomeSettings,
  type HomeSettingsGroup,
  type TrustItemInput,
  type TrustItemRecord,
} from "./home-content";
import { isSafeLink } from "./navigation";
import { OrderedContentAdmin, type ContentActor } from "./ordered-content-admin";

// Slides and banners are photos; the intro logo may also be the SVG clock of the charter (BO-07 §5).
const PHOTO: readonly ReferencedMediaKind[] = ["image"];
const LOGO: readonly ReferencedMediaKind[] = ["image", "svg"];

const HOME_MODULE = "home";
const FEATURED_MODULE = "featured";

// "Bandeau d'été (copie)"; a copy of an item without a title is just "(copie)".
function copiedLabel(label: string, suffix: string): string {
  return label.trim() === "" ? suffix : `${label} ${suffix}`;
}

function assertSafeOptionalLink(link: string): void {
  if (link !== "" && !isSafeLink(link)) throw new InvalidHomeContent("unsafeLink");
}

function assertPeriod(startsAt: Date | null, endsAt: Date | null): void {
  if (startsAt && endsAt && endsAt <= startsAt) throw new InvalidHomeContent("invalidPeriod");
}

// Home page administration (BO-06 §2-3): sections, slides, announcement bar, banners, reassurance, settings.
export class HomeAdmin {
  private readonly slides: OrderedContentAdmin<HeroSlideRecord, HeroSlideInput>;
  private readonly announcements: OrderedContentAdmin<AnnouncementRecord, AnnouncementInput>;
  private readonly banners: OrderedContentAdmin<BannerRecord, BannerInput>;
  private readonly trust: OrderedContentAdmin<TrustItemRecord, TrustItemInput>;

  constructor(
    private readonly repository: HomeRepository,
    private readonly auditLog: AuditLog,
    private readonly media: MediaUsability,
  ) {
    this.slides = new OrderedContentAdmin(repository.slides, auditLog, { module: HOME_MODULE, entity: "heroSlide" });
    this.announcements = new OrderedContentAdmin(repository.announcements, auditLog, { module: HOME_MODULE, entity: "announcement" });
    this.banners = new OrderedContentAdmin(repository.banners, auditLog, { module: HOME_MODULE, entity: "banner" });
    this.trust = new OrderedContentAdmin(repository.trust, auditLog, { module: HOME_MODULE, entity: "trustItem" });
  }

  async saveSection(actor: ContentActor, key: HomeSectionKey, input: HomeSectionInput): Promise<void> {
    const before = (await this.repository.sections.list()).find((section) => section.key === key);
    if (!before) throw new ContentItemNotFound("HomeSection");
    await this.repository.sections.save(key, input, actor.userId);
    await this.auditLog.record({ userId: actor.userId, action: "homeSection.updated", module: HOME_MODULE, entityType: "homeSection", entityId: key, before: { ...before }, after: { ...input } });
  }

  async moveSection(actor: ContentActor, key: HomeSectionKey, direction: "up" | "down"): Promise<void> {
    await this.repository.sections.move(key, direction);
    await this.auditLog.record({ userId: actor.userId, action: "homeSection.reordered", module: HOME_MODULE, entityType: "homeSection", entityId: key, after: { direction } });
  }

  async saveSlide(actor: ContentActor, id: string | null, input: HeroSlideInput): Promise<string> {
    if (!input.imageId) throw new InvalidHomeContent("needsImage");
    assertSafeOptionalLink(input.link);
    assertPeriod(input.startsAt, input.endsAt);
    await assertUsableMedia(this.media, [input.imageId, input.mobileImageId], { kinds: PHOTO });
    return this.slides.save(actor, id, input);
  }
  // The copy is a draft with the same visuals, so it never goes live by accident (BO-03.6). The visuals are checked again:
  // one may have been removed from the library since the source was saved.
  async duplicateSlide(actor: ContentActor, id: string, copySuffix: string): Promise<string> {
    const source = await this.repository.slides.find(id);
    if (!source) throw new ContentItemNotFound("heroSlide");
    await assertUsableMedia(this.media, [source.imageId, source.mobileImageId], { kinds: PHOTO });
    return this.slides.duplicate(actor, id, ({ id: _id, position: _position, ...input }) => ({ ...input, title: copiedLabel(input.title, copySuffix), status: "draft" }));
  }
  reorderSlides = (actor: ContentActor, orderedIds: readonly string[]) => this.slides.reorder(actor, orderedIds);
  deleteSlide = (actor: ContentActor, id: string) => this.slides.delete(actor, id);
  moveSlide = (actor: ContentActor, id: string, direction: "up" | "down") => this.slides.move(actor, id, direction);

  async saveAnnouncement(actor: ContentActor, id: string | null, input: AnnouncementInput): Promise<string> {
    assertSafeOptionalLink(input.link);
    assertPeriod(input.startsAt, input.endsAt);
    return this.announcements.save(actor, id, input);
  }
  reorderAnnouncements = (actor: ContentActor, orderedIds: readonly string[]) => this.announcements.reorder(actor, orderedIds);
  deleteAnnouncement = (actor: ContentActor, id: string) => this.announcements.delete(actor, id);
  moveAnnouncement = (actor: ContentActor, id: string, direction: "up" | "down") => this.announcements.move(actor, id, direction);

  async saveBanner(actor: ContentActor, id: string | null, input: BannerInput): Promise<string> {
    if (!input.imageId) throw new InvalidHomeContent("needsImage");
    assertSafeOptionalLink(input.link);
    assertPeriod(input.startsAt, input.endsAt);
    await assertUsableMedia(this.media, [input.imageId, input.mobileImageId], { kinds: PHOTO });
    return this.banners.save(actor, id, input);
  }
  async duplicateBanner(actor: ContentActor, id: string, copySuffix: string): Promise<string> {
    const source = await this.repository.banners.find(id);
    if (!source) throw new ContentItemNotFound("banner");
    await assertUsableMedia(this.media, [source.imageId, source.mobileImageId], { kinds: PHOTO });
    return this.banners.duplicate(actor, id, ({ id: _id, position: _position, ...input }) => ({ ...input, name: copiedLabel(input.name, copySuffix), status: "draft" }));
  }
  reorderBanners = (actor: ContentActor, orderedIds: readonly string[]) => this.banners.reorder(actor, orderedIds);
  deleteBanner = (actor: ContentActor, id: string) => this.banners.delete(actor, id);
  moveBanner = (actor: ContentActor, id: string, direction: "up" | "down") => this.banners.move(actor, id, direction);

  saveTrustItem = (actor: ContentActor, id: string | null, input: TrustItemInput) => this.trust.save(actor, id, input);
  reorderTrustItems = (actor: ContentActor, orderedIds: readonly string[]) => this.trust.reorder(actor, orderedIds);
  deleteTrustItem = (actor: ContentActor, id: string) => this.trust.delete(actor, id);
  moveTrustItem = (actor: ContentActor, id: string, direction: "up" | "down") => this.trust.move(actor, id, direction);

  // The featured settings belong to the `featured` right; the other groups to `home` (docs/back-office/02).
  async saveSettings<G extends HomeSettingsGroup>(actor: ContentActor, group: G, values: HomeSettings[G]): Promise<void> {
    if (group === "featured" && (values as HomeSettings["featured"]).itemCount < MIN_FEATURED_ITEMS) throw new InvalidHomeContent("notEnoughItems");
    if (group === "animations") await assertUsableMedia(this.media, [(values as HomeSettings["animations"]).introLogoMediaId], { kinds: LOGO });
    const before = await this.repository.settings(group);
    await this.repository.saveSettings(group, values, actor.userId);
    await this.auditLog.record({
      userId: actor.userId,
      action: `homeSettings.${group}.updated`,
      module: group === "featured" ? FEATURED_MODULE : HOME_MODULE,
      entityType: "homeSettings",
      entityId: group,
      before: { ...before },
      after: { ...values },
    });
  }
}
